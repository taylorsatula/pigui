// Where a new session will work, and the query string that names it. The New session page keeps the target in its
// URL (`/?place=repo&repo=…&mode=continue&branch=…&from=…`), so a reload keeps it and an old link still lands on it;
// the server renders the page and the chips from the same query the client writes. This module is served to the
// browser as /shared/start-target.js, so the format is defined once.

export type StartTarget =
	| { place: "local"; dir: string }
	/** A new branch, cut from `base`, or from the repository's default branch when none was chosen. */
	| { place: "repo"; repo: string; mode: "new"; base?: string }
	/** An existing branch; with `from`, taken from that session's clone, unpushed commits and all. */
	| { place: "repo"; repo: string; mode: "continue"; branch: string; from?: number };

export function parsePositiveInt(raw: string | undefined | null): number | undefined {
	if (raw === undefined || raw === null || !/^\d+$/.test(raw)) return undefined;
	const n = Number(raw);
	return Number.isSafeInteger(n) && n > 0 ? n : undefined;
}

/** The query string that names `target`, read back by the server on `/` and by the sheets that change it. */
export function startQuery(target: StartTarget): string {
	const params = new URLSearchParams({ place: target.place });
	if (target.place === "local") {
		params.set("dir", target.dir);
		return params.toString();
	}
	params.set("repo", target.repo);
	params.set("mode", target.mode);
	if (target.mode === "new") {
		if (target.base !== undefined) params.set("base", target.base);
		return params.toString();
	}
	params.set("branch", target.branch);
	if (target.from !== undefined) params.set("from", String(target.from));
	return params.toString();
}

/** The target a query names, as `startQuery` writes it; undefined when it names none, or one that is not valid. */
export function parseStartTarget(params: URLSearchParams, onPrem: boolean): StartTarget | undefined {
	const place = params.get("place");
	if (place === "local") {
		if (!onPrem) return undefined;
		const dir = params.get("dir")?.trim() || "~";
		return { place: "local", dir };
	}
	if (place !== "repo") return undefined;
	const repo = params.get("repo")?.trim() ?? "";
	if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) return undefined;
	if (params.get("mode") === "continue") {
		const branch = params.get("branch")?.trim() ?? "";
		if (branch === "") return undefined;
		const from = parsePositiveInt(params.get("from"));
		return from === undefined ? { place: "repo", repo, mode: "continue", branch } : { place: "repo", repo, mode: "continue", branch, from };
	}
	const base = params.get("base")?.trim() ?? "";
	return base === "" ? { place: "repo", repo, mode: "new" } : { place: "repo", repo, mode: "new", base };
}

/** The target a `data-start-target` element carries, as the chips render it; undefined when it names none. */
export function startTargetFromDataset(dataset: {
	place?: string;
	dir?: string;
	repo?: string;
	branchMode?: string;
	ref?: string;
	from?: string;
}): StartTarget | undefined {
	if (dataset.place === "local") return { place: "local", dir: dataset.dir || "~" };
	if (dataset.place !== "repo" || !dataset.repo) return undefined;
	if (dataset.branchMode === "continue" && dataset.ref) {
		const from = parsePositiveInt(dataset.from);
		return from === undefined
			? { place: "repo", repo: dataset.repo, mode: "continue", branch: dataset.ref }
			: { place: "repo", repo: dataset.repo, mode: "continue", branch: dataset.ref, from };
	}
	return dataset.ref ? { place: "repo", repo: dataset.repo, mode: "new", base: dataset.ref } : { place: "repo", repo: dataset.repo, mode: "new" };
}
