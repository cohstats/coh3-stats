import fs from "fs";
import path from "path";
import type {
  FullConfig,
  FullResult,
  Reporter,
  Suite,
  TestCase,
  TestError,
} from "@playwright/test/reporter";

/** GitHub drops a step summary over 1 MiB, so the details are capped well below that. */
const MAX_ERROR_LENGTH = 3000;
const MAX_DETAILED_FAILURES = 50;
/** GitHub shows at most 10 error annotations per step. */
const MAX_ANNOTATIONS = 10;
const SLOWEST_COUNT = 10;

const stripAnsi = (text: string) => text.replace(/\u001b\[[0-9;]*m/g, "");

/** Titles end up inside of tables and HTML tags. */
const escapeText = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/([|*_`[\]\\])/g, "\\$1")
    .replace(/\r?\n/g, " ");

/** Same as above for text in raw HTML, where markdown escapes would be printed as they are. */
const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const escapeCommand = (text: string) =>
  text.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");

const escapeCommandProperty = (text: string) =>
  escapeCommand(text).replace(/:/g, "%3A").replace(/,/g, "%2C");

const formatDuration = (ms: number) => {
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
};

const errorText = (error?: TestError) => {
  const text = stripAnsi(
    [error?.message ?? error?.value ?? "No error message", error?.snippet]
      .filter(Boolean)
      .join("\n\n"),
  );
  return text.length > MAX_ERROR_LENGTH ? `${text.slice(0, MAX_ERROR_LENGTH)}\n…` : text;
};

/** The longer fence keeps the block intact when the error itself contains a ``` fence. */
const codeBlock = (text: string) => ["`````text", text, "`````"].join("\n");

const details = (summary: string, body: string) =>
  `<details><summary>${summary}</summary>\n\n${body}\n\n</details>`;

/**
 * Writes the results to the GitHub Actions job summary and annotates every failed test once.
 *
 * Used instead of the built-in `github` reporter, which adds an annotation for every retry - a few
 * failed tests then use up the annotation limit and hide the rest.
 */
export default class GithubSummaryReporter implements Reporter {
  private rootDir = "";
  private suite?: Suite;
  private globalErrors: TestError[] = [];

  onBegin(config: FullConfig, suite: Suite) {
    // `rootDir` is the test directory, the links and annotations need paths from the repo root.
    this.rootDir = config.configFile ? path.dirname(config.configFile) : config.rootDir;
    this.suite = suite;
  }

  onError(error: TestError) {
    this.globalErrors.push(error);
  }

  onEnd(result: FullResult) {
    const tests = this.suite?.allTests() ?? [];
    // Tests without a result never started, eg. because the run timed out.
    const started = tests.filter((test) => test.results.length > 0);
    const byOutcome = (outcome: ReturnType<TestCase["outcome"]>) =>
      started.filter((test) => test.outcome() === outcome);

    const failed = byOutcome("unexpected");
    this.annotate(failed);

    const summaryFile = process.env.GITHUB_STEP_SUMMARY;
    if (!summaryFile) return;

    const summary = this.buildSummary(result, {
      failed,
      flaky: byOutcome("flaky"),
      passed: byOutcome("expected"),
      skipped: byOutcome("skipped"),
      notRun: tests.filter((test) => test.results.length === 0),
    });
    try {
      fs.appendFileSync(summaryFile, summary);
    } catch (e) {
      console.error("Failed to write the GitHub job summary:", e);
    }
  }

  printsToStdio() {
    return false;
  }

  private buildSummary(
    result: FullResult,
    groups: Record<"failed" | "flaky" | "passed" | "skipped" | "notRun", TestCase[]>,
  ) {
    const { failed, flaky, passed, skipped, notRun } = groups;
    const all = Object.values(groups).flat();
    const projects = [...new Set(all.map((test) => this.projectName(test)))].join(", ");
    const icon = result.status === "passed" ? (flaky.length > 0 ? "⚠️" : "✅") : "❌";
    const status = result.status === "timedout" ? "timed out" : result.status;

    const sections = [
      `## ${icon} Playwright ${status}${projects ? ` - ${projects}` : ""}`,
      [
        "| ❌ Failed | ⚠️ Flaky | ✅ Passed | ⏭️ Skipped | 🚫 Not run | ⏱️ Duration |",
        "| :-: | :-: | :-: | :-: | :-: | :-: |",
        `| ${failed.length} | ${flaky.length} | ${passed.length} | ${skipped.length} | ${notRun.length} | ${formatDuration(result.duration)} |`,
      ].join("\n"),
    ];

    if (this.globalErrors.length > 0) {
      sections.push(
        "### 💥 Errors outside of tests",
        ...this.globalErrors.map((error) => codeBlock(errorText(error))),
      );
    }

    if (failed.length > 0) {
      sections.push(`### ❌ Failed tests (${failed.length})`);
      for (const [file, tests] of this.groupByFile(failed.slice(0, MAX_DETAILED_FAILURES))) {
        sections.push(
          `**${escapeText(file)}** (${tests.length})`,
          ...tests.map((test) => this.failureDetails(test)),
        );
      }
      if (failed.length > MAX_DETAILED_FAILURES) {
        sections.push(`…and ${failed.length - MAX_DETAILED_FAILURES} more, see the HTML report.`);
      }
    }

    if (flaky.length > 0) {
      sections.push(
        `### ⚠️ Flaky tests (${flaky.length})`,
        "These failed first and passed on a retry.",
        ...flaky.map((test) => this.failureDetails(test)),
      );
    }

    if (skipped.length > 0) {
      const rows = skipped.map((test) => {
        const reason = [...test.annotations, ...test.results.flatMap((r) => r.annotations)].find(
          ({ type, description }) => (type === "skip" || type === "fixme") && description,
        )?.description;
        return `| ${this.link(test)} | ${escapeText(this.title(test))} | ${escapeText(reason ?? "-")} |`;
      });
      sections.push(
        details(
          `⏭️ Skipped tests (${skipped.length})`,
          ["| Location | Test | Reason |", "| --- | --- | --- |", ...rows].join("\n"),
        ),
      );
    }

    const slowest = [...failed, ...flaky, ...passed]
      .map((test) => ({ test, duration: Math.max(...test.results.map((r) => r.duration)) }))
      .sort((a, b) => b.duration - a.duration)
      .slice(0, SLOWEST_COUNT);
    if (slowest.length > 0) {
      sections.push(
        details(
          `🐢 Slowest tests (${slowest.length})`,
          [
            "| Duration | Location | Test |",
            "| --: | --- | --- |",
            ...slowest.map(
              ({ test, duration }) =>
                `| ${formatDuration(duration)} | ${this.link(test)} | ${escapeText(this.title(test))} |`,
            ),
          ].join("\n"),
        ),
      );
    }

    return `${sections.join("\n\n")}\n\n`;
  }

  private failureDetails(test: TestCase) {
    const attempts = test.results.length;
    const errors = this.lastErrors(test);
    return details(
      `${escapeHtml(this.title(test))}${attempts > 1 ? ` (${attempts} attempts)` : ""}`,
      [this.link(test), ...errors.map((error) => codeBlock(errorText(error)))].join("\n\n"),
    );
  }

  /** The retries mostly repeat the same error, so only the last attempt that has one is shown. */
  private lastErrors(test: TestCase): TestError[] {
    return test.results.findLast((r) => r.errors.length > 0)?.errors ?? [];
  }

  private annotate(failed: TestCase[]) {
    for (const test of failed.slice(0, MAX_ANNOTATIONS)) {
      const error = this.lastErrors(test)[0];
      // Point at the failed assertion, unless it is in a helper outside of the spec.
      const line =
        error?.location?.file === test.location.file ? error.location.line : test.location.line;
      const properties = [
        `file=${escapeCommandProperty(this.file(test))}`,
        `line=${line}`,
        `title=${escapeCommandProperty(`[${this.projectName(test)}] ${this.title(test)}`)}`,
      ].join(",");
      console.log(`::error ${properties}::${escapeCommand(errorText(error))}`);
    }
  }

  private groupByFile(tests: TestCase[]) {
    const groups = new Map<string, TestCase[]>();
    for (const test of tests) {
      const file = this.file(test);
      groups.set(file, [...(groups.get(file) ?? []), test]);
    }
    return groups;
  }

  private projectName(test: TestCase) {
    return test.parent.project()?.name ?? "";
  }

  private file(test: TestCase) {
    return path.relative(this.rootDir, test.location.file).split(path.sep).join("/");
  }

  /** `titlePath()` is root > project > file > describes > test. */
  private title(test: TestCase) {
    return test.titlePath().slice(3).join(" › ");
  }

  private link(test: TestCase) {
    const { GITHUB_SERVER_URL, GITHUB_REPOSITORY, GITHUB_SHA } = process.env;
    const file = this.file(test);
    const label = `\`${file}:${test.location.line}\``;
    if (!GITHUB_SERVER_URL || !GITHUB_REPOSITORY || !GITHUB_SHA) return label;
    return `[${label}](${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/blob/${GITHUB_SHA}/${file}#L${test.location.line})`;
  }
}
