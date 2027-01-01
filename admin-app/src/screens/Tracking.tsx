import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api } from "../api";
import {
	btc,
	errorMessage,
	History,
	Rows,
	SearchForm,
	Section,
	useNotice,
} from "../ui";

export function AddressScreen() {
	const notice = useNotice();
	const client = useQueryClient();
	const [address, setAddress] = useState("");
	const [rescanForm, setRescanForm] = useState(false);
	const info = useQuery({
		queryKey: ["address", address],
		queryFn: ({ signal }) => api.address(address, signal),
		enabled: Boolean(address),
	});
	const wallet = useQuery({
		queryKey: ["wallet", address],
		queryFn: ({ signal }) => api.wallet(address, signal),
		enabled: Boolean(address && info.data?.tracked),
	});
	const pairing = useQuery({
		queryKey: ["pairing"],
		queryFn: ({ signal }) => api.pairing(signal),
	});
	const importAddress = useMutation({
		mutationFn: () => api.wallet(address),
		onSuccess: async () => {
			await client.invalidateQueries({ queryKey: ["address", address] });
			await client.invalidateQueries({ queryKey: ["wallet", address] });
			notice.show("info", "Import complete");
		},
		onError: (error) => notice.show("error", errorMessage(error)),
	});
	const rescan = useMutation({
		mutationFn: () => api.addressRescan(address),
		onSuccess: async () => {
			setRescanForm(false);
			await client.invalidateQueries({ queryKey: ["address", address] });
			await client.invalidateQueries({ queryKey: ["wallet", address] });
			notice.show("info", "Rescan complete");
		},
		onError: (error) => notice.show("error", errorMessage(error)),
	});
	function reset() {
		setAddress("");
		setRescanForm(false);
		notice.clear();
	}
	const tracked = info.data?.tracked;
	return (
		<div id="addresses-tool">
			<h1>Addresses</h1>
			<p className="box-context">
				Check whether your Dojo tracks an address, import it or rescan its
				history.
			</p>
			<div>
				{!address && (
					<SearchForm
						id="address"
						label="Bitcoin address"
						action="Check address"
						onSearch={setAddress}
					/>
				)}
				{address && info.isPending && (
					<div className="box">
						<div>Searching…</div>
					</div>
				)}
				{address && info.isError && (
					<div className="box">
						<div>
							<p role="alert">{errorMessage(info.error)}</p>
							<button type="button" className="btn btn-primary" onClick={reset}>
								Search another address
							</button>
						</div>
					</div>
				)}
				{address && info.data && !tracked && (
					<div id="addresses-tool-import" className="box">
						<div>
							<p>
								This address isn’t tracked by your Dojo. Import it to track its
								activity.
							</p>
							<code className="identifier">{address}</code>
							<div className="actions">
								<button
									type="button"
									className="btn btn-primary"
									onClick={() => {
										notice.show(
											"message",
											"Processing address import. Please wait...",
										);
										importAddress.mutate();
									}}
									disabled={importAddress.isPending}
								>
									Import
								</button>
								<button type="button" className="btn" onClick={reset}>
									Cancel
								</button>
							</div>
						</div>
					</div>
				)}
				{address && tracked && (
					<div id="addresses-tool-details" className="stack">
						<div id="addresses-tool-header">
							<div className="box">
								<div id="addr-value" className="identifier">
									{address}
								</div>
							</div>
						</div>
						<div
							id={
								rescanForm
									? "addresses-rescans-actions"
									: "addresses-tool-actions"
							}
						>
							<div className="actions">
								{rescanForm ? (
									<>
										Do you want to rescan this address?
										<button
											type="button"
											className="btn btn-primary"
											disabled={rescan.isPending}
											onClick={() => {
												notice.show(
													"message",
													"Processing address rescan. Please wait...",
												);
												rescan.mutate();
											}}
										>
											Rescan
										</button>
										<button
											type="button"
											className="btn"
											onClick={() => setRescanForm(false)}
										>
											Cancel
										</button>
									</>
								) : (
									<>
										<button
											type="button"
											className="btn btn-primary"
											onClick={() => setRescanForm(true)}
										>
											Rescan address
										</button>
										<button type="button" className="btn" onClick={reset}>
											Search another address
										</button>
									</>
								)}
							</div>
						</div>
						<div id="addresses-tool-details-row1">
							<Section id="box-general" title="General information">
								<Rows
									rows={[
										["Balance", btc(info.data?.balance)],
										["Transactions", info.data?.n_tx],
										[
											"Unspent outputs",
											wallet.data?.unspent_outputs?.length ?? "—",
										],
										[
											"SegWit",
											info.data?.segwit == null
												? "—"
												: info.data.segwit
													? "Yes"
													: "No",
										],
										[
											"Address type",
											info.data?.type === "hd"
												? "Derived from an XPUB"
												: "Loose address",
										],
									]}
								/>
							</Section>
						</div>
						{info.data?.type === "hd" && (
							<div id="addresses-tool-details-row2">
								<Section id="box-hd" title="Derivation">
									<Rows
										rows={[
											["Derivation path", info.data?.path],
											[
												"Derived from",
												<code key="xpub">{info.data?.xpub}</code>,
											],
										]}
									/>
								</Section>
							</div>
						)}
						{wallet.isPending ? (
							<p role="status">Loading history…</p>
						) : wallet.isError ? (
							<p role="alert">{errorMessage(wallet.error)}</p>
						) : (
							<History
								id="addresses-tool-details-row3"
								txs={wallet.data?.txs}
								utxos={wallet.data?.unspent_outputs?.toSorted(
									(a, b) => a.confirmations - b.confirmations,
								)}
								explorer={pairing.data?.explorer}
							/>
						)}
					</div>
				)}
			</div>
		</div>
	);
}

export function XpubScreen() {
	const notice = useNotice();
	const client = useQueryClient();
	const [xpub, setXpub] = useState("");
	const [mode, setMode] = useState<
		"view" | "import" | "retype" | "rescan" | "delete" | "export"
	>("view");
	const [derivation, setDerivation] = useState("auto");
	const [startIndex, setStartIndex] = useState("0");
	const [lookahead, setLookahead] = useState("100");
	const [exportType, setExportType] = useState("full");
	const [waiting, setWaiting] = useState(false);
	const info = useQuery({
		queryKey: ["xpub", xpub],
		queryFn: ({ signal }) => api.xpub(xpub, signal),
		enabled: Boolean(xpub),
	});
	const wallet = useQuery({
		queryKey: ["wallet", xpub],
		queryFn: ({ signal }) => api.wallet(xpub, signal),
		enabled: Boolean(xpub && info.data?.tracked),
	});
	const pairing = useQuery({
		queryKey: ["pairing"],
		queryFn: ({ signal }) => api.pairing(signal),
	});
	const status = useQuery({
		queryKey: ["xpub-import-status", xpub],
		queryFn: ({ signal }) => api.xpubRescanStatus(xpub, signal),
		enabled: waiting,
		refetchInterval: waiting ? 1000 : false,
		retry: true,
	});
	const nodeStatus = useQuery({
		queryKey: ["status"],
		queryFn: ({ signal }) => api.status(signal),
	});
	useEffect(() => {
		if (!waiting || !status.data || status.data.data.import_in_progress) return;
		setWaiting(false);
		setMode("view");
		void Promise.all([
			client.invalidateQueries({ queryKey: ["xpub", xpub] }),
			client.invalidateQueries({ queryKey: ["wallet", xpub] }),
		]);
		notice.show(
			"info",
			status.data.data.status === "rescan"
				? "Rescan complete"
				: "Import complete",
		);
	}, [waiting, status.data, xpub, client, notice.show]);
	useEffect(() => {
		if (waiting && status.data?.data.import_in_progress) {
			const { status: operation, hits } = status.data.data;
			notice.show(
				"message",
				`${operation === "rescan" ? "Rescan" : "Import"} in progress (${hits} ${operation === "rescan" ? "hits detected" : "transactions imported"})`,
			);
		}
	}, [waiting, status.data, notice.show]);
	const importXpub = useMutation({
		mutationFn: () => {
			let segwit =
				derivation === "bip49" || derivation === "bip84"
					? derivation
					: undefined;
			if (derivation === "auto") {
				if (/^(ypub|upub)/.test(xpub)) segwit = "bip49";
				if (/^(zpub|vpub)/.test(xpub)) segwit = "bip84";
			}
			return api.xpubImport({ xpub, type: "restore", force: true, segwit });
		},
		onSuccess: () => {
			client.removeQueries({ queryKey: ["xpub-import-status", xpub] });
			setWaiting(true);
			notice.show("message", "Processing XPUB import. Please wait...");
		},
		onError: (error) => notice.show("error", errorMessage(error)),
	});
	const rescan = useMutation({
		mutationFn: () =>
			api.xpubRescan(xpub, Number(lookahead), Number(startIndex)),
		onSuccess: () => {
			client.removeQueries({ queryKey: ["xpub-import-status", xpub] });
			setWaiting(true);
			notice.show("message", "Processing XPUB rescan. Please wait...");
		},
		onError: (error) => notice.show("error", errorMessage(error)),
	});
	const remove = useMutation({
		mutationFn: () => api.xpubDelete(xpub),
		onSuccess: () => {
			reset();
			notice.show("info", "XPUB deleted");
		},
		onError: (error) => notice.show("error", errorMessage(error)),
	});
	const exportHistory = useMutation({
		mutationFn: () => api.txs(xpub, exportType === "notNull"),
		onSuccess: (result) => {
			if (result.txs?.length) {
				const csv = [
					"height,txid,date,flow",
					...result.txs.map((tx) =>
						[
							tx.block_height,
							tx.hash,
							new Date(tx.time * 1000).toString(),
							Number(tx.result) / 100_000_000,
						].join(","),
					),
				].join("\n");
				const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
				const url = URL.createObjectURL(blob);
				const link = document.createElement("a");
				link.href = url;
				link.download = "xpub-history.csv";
				link.click();
				URL.revokeObjectURL(url);
			}
			setMode("view");
			notice.show("info", "Transactional history successfully exported.");
		},
		onError: (error) => notice.show("error", errorMessage(error)),
	});
	function reset() {
		setXpub("");
		setMode("view");
		setWaiting(false);
		notice.clear();
	}
	const showImport =
		xpub &&
		info.data &&
		(!info.data?.tracked || mode === "retype" || mode === "import");
	const showDetails =
		xpub && info.data?.tracked && mode !== "retype" && mode !== "import";
	const indexerType = nodeStatus.data?.indexer?.type;
	const disableLookahead =
		indexerType === "third_party_explorer" ||
		indexerType === "local_rest_indexer";
	return (
		<div id="xpubs-tool">
			<h1>XPUBs</h1>
			<p className="box-context">
				Check tracking, import an extended public key or manage its transaction
				history.
			</p>
			<div>
				{!xpub && (
					<SearchForm
						id="xpub"
						label="Extended public key (XPUB)"
						action="Check XPUB"
						onSearch={setXpub}
					/>
				)}
				{xpub && info.isPending && (
					<div className="box">
						<div>Searching…</div>
					</div>
				)}
				{xpub && info.isError && (
					<div className="box">
						<div>
							<p role="alert">{errorMessage(info.error)}</p>
							<button type="button" className="btn btn-primary" onClick={reset}>
								Search another XPUB
							</button>
						</div>
					</div>
				)}
				{showImport && (
					<div id="xpubs-tool-import" className="box">
						<div>
							{mode === "retype" ? (
								<div>
									Do you want to reimport this XPUB with a new derivation type?
									<br />
									<br />
									WARNING: Are you sure you need to retype this XPUB? Generally,
									the 'auto' derivation will type your XPUB correctly.
									<br />
									Retyping your XPUB is reserved for very specific
									circumstances, and should not be taken lightly.
									<br />
									If in doubt, contact{" "}
									<a href="mailto:support@samouraiwallet.com">
										support@samouraiwallet.com
									</a>
								</div>
							) : (
								<div>
									This XPUB isn't tracked by your Dojo. Do you want to import it
									and track its activity?
								</div>
							)}
							<code className="identifier">{xpub}</code>
							<div className="actions">
								<label>
									Derivation
									<select
										value={derivation}
										onChange={(e) => setDerivation(e.target.value)}
									>
										<option value="auto">Auto</option>
										<option value="bip44">BIP44</option>
										<option value="bip49">BIP49</option>
										<option value="bip84">BIP84</option>
									</select>
								</label>
								<button
									type="button"
									className="btn btn-primary"
									disabled={waiting || importXpub.isPending}
									onClick={() => importXpub.mutate()}
								>
									Import
								</button>
								<button
									type="button"
									className="btn"
									onClick={() =>
										mode === "retype" ? setMode("view") : reset()
									}
								>
									Cancel
								</button>
							</div>
						</div>
					</div>
				)}
				{showDetails && (
					<div id="xpubs-tool-details" className="stack">
						<div id="xpubs-tool-header">
							<div className="box">
								<div id="xpub-value" className="identifier">
									{xpub}
								</div>
							</div>
						</div>
						<div
							id={
								mode === "rescan"
									? "xpubs-rescans-actions"
									: mode === "delete"
										? "xpubs-deletion-actions"
										: mode === "export"
											? "xpubs-export-actions"
											: "xpubs-tool-actions"
							}
						>
							<div className="actions">
								{mode === "view" ? (
									<>
										<button
											type="button"
											className="btn btn-primary"
											onClick={() => setMode("rescan")}
										>
											Rescan
										</button>
										<button
											type="button"
											className="btn"
											onClick={() => setMode("retype")}
										>
											Retype
										</button>
										<button
											type="button"
											className="btn btn-danger"
											onClick={() => setMode("delete")}
										>
											Delete
										</button>
										<button
											type="button"
											className="btn"
											onClick={() => setMode("export")}
										>
											Export CSV
										</button>
										<button type="button" className="btn" onClick={reset}>
											Search another XPUB
										</button>
									</>
								) : mode === "rescan" ? (
									<>
										<label>
											Start index
											<input
												type="text"
												placeholder="index"
												value={startIndex}
												onChange={(e) => setStartIndex(e.target.value)}
											/>
										</label>
										<label>
											Lookahead (addresses)
											<input
												type="text"
												placeholder="#addresses"
												value={lookahead}
												disabled={disableLookahead}
												onChange={(e) => setLookahead(e.target.value)}
											/>
										</label>
										<button
											type="button"
											className="btn btn-primary"
											disabled={waiting || rescan.isPending}
											onClick={() => rescan.mutate()}
										>
											Rescan
										</button>
										<button
											type="button"
											className="btn"
											onClick={() => setMode("view")}
										>
											Cancel
										</button>
									</>
								) : mode === "delete" ? (
									<>
										Do you want to delete this XPUB?
										<button
											type="button"
											className="btn btn-danger"
											disabled={remove.isPending}
											onClick={() => remove.mutate()}
										>
											Delete
										</button>
										<button
											type="button"
											className="btn"
											onClick={() => setMode("view")}
										>
											Cancel
										</button>
									</>
								) : (
									<>
										<label>
											Transactions to export
											<select
												value={exportType}
												onChange={(e) => setExportType(e.target.value)}
											>
												<option value="full">All transactions</option>
												<option value="notNull">Balance changes only</option>
											</select>
										</label>
										<button
											type="button"
											className="btn btn-primary"
											disabled={exportHistory.isPending}
											onClick={() => exportHistory.mutate()}
										>
											Export
										</button>
										<button
											type="button"
											className="btn"
											onClick={() => setMode("view")}
										>
											Cancel
										</button>
									</>
								)}
							</div>
						</div>
						<div id="xpubs-tool-details-row1" className="columns">
							<Section id="box-general" title="General information">
								<Rows
									rows={[
										["Derivation type", info.data?.derivation],
										["Balance", btc(info.data?.balance)],
										["Transactions", info.data?.n_tx],
										[
											"Unspent outputs",
											wallet.data?.unspent_outputs?.length ?? "—",
										],
										["Tracked since", info.data?.created],
									]}
								/>
							</Section>
							<Section id="box-derivation" title="XPUB derivation">
								<Rows
									rows={[
										["Account", info.data?.account],
										["Depth", info.data?.depth],
									]}
								/>
								<table className="indices">
									<thead>
										<tr>
											<th>Index</th>
											<th>External</th>
											<th>Internal</th>
										</tr>
									</thead>
									<tbody>
										<tr>
											<th scope="row">First unused</th>
											<td>{info.data?.unused?.external ?? "—"}</td>
											<td>{info.data?.unused?.internal ?? "—"}</td>
										</tr>
										<tr>
											<th scope="row">Last derived</th>
											<td>{info.data?.derived?.external ?? "—"}</td>
											<td>{info.data?.derived?.internal ?? "—"}</td>
										</tr>
									</tbody>
								</table>
							</Section>
						</div>
						{wallet.isPending ? (
							<p role="status">Loading history…</p>
						) : wallet.isError ? (
							<p role="alert">{errorMessage(wallet.error)}</p>
						) : (
							<History
								id="xpubs-tool-details-row2"
								txs={wallet.data?.txs}
								utxos={wallet.data?.unspent_outputs?.toSorted(
									(a, b) => a.confirmations - b.confirmations,
								)}
								explorer={pairing.data?.explorer}
							/>
						)}
					</div>
				)}
			</div>
		</div>
	);
}
