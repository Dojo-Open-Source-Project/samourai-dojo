import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../api";
import {
	btc,
	date,
	errorMessage,
	explorerUrl,
	Rows,
	SearchForm,
	Section,
	useNotice,
} from "../ui";

export function TransactionsScreen() {
	const notice = useNotice();
	const [txid, setTxid] = useState("");
	const tx = useQuery({
		queryKey: ["transaction", txid],
		queryFn: ({ signal }) => api.tx(txid, signal),
		enabled: Boolean(txid),
	});
	const hex = useQuery({
		queryKey: ["transaction-hex", txid],
		queryFn: ({ signal }) => api.txHex(txid, signal),
		enabled: Boolean(tx.data),
	});
	const pairing = useQuery({
		queryKey: ["pairing"],
		queryFn: ({ signal }) => api.pairing(signal),
	});
	const href = explorerUrl(txid, pairing.data?.explorer);
	function reset() {
		setTxid("");
		notice.clear();
	}
	const data = tx.data;
	const amount = data
		? Number(data.fees ?? 0) +
			(data.outputs ?? []).reduce(
				(sum, output) => sum + Number(output.value ?? 0),
				0,
			)
		: 0;
	const locktime = Number(data?.locktime ?? 0);
	return (
		<div id="txs-tool">
			<h1>Transactions</h1>
			<p className="box-context">
				Find a transaction in a block or in your node’s mempool.
			</p>
			<div>
				{!txid && (
					<SearchForm
						id="txid"
						label="Transaction ID (TXID)"
						action="Find transaction"
						onSearch={setTxid}
					/>
				)}
				{txid && tx.isPending && (
					<div className="box">
						<div>Searching…</div>
					</div>
				)}
				{txid && tx.isError && (
					<div className="box">
						<div>
							<p role="alert">
								Transaction lookup failed. {errorMessage(tx.error)}
							</p>
							<button type="button" className="btn btn-primary" onClick={reset}>
								Search another transaction
							</button>
						</div>
					</div>
				)}
				{data && (
					<div id="txs-tool-details" className="stack">
						<div id="txs-tool-header">
							<div className="box">
								<div className="identifier">
									{href ? (
										<a
											id="txid-value"
											href={href}
											target="_blank"
											rel="noreferrer"
										>
											{txid}
										</a>
									) : (
										<span id="txid-value">{txid}</span>
									)}
								</div>
							</div>
						</div>
						<div id="txs-tool-actions">
							<div className="actions">
								<button
									type="button"
									className="btn btn-primary"
									onClick={reset}
								>
									Search another transaction
								</button>
							</div>
						</div>
						<div id="txs-tool-details-row1" className="columns">
							<Section id="box-general" title="General information">
								<Rows
									rows={[
										["First-seen date", date(data.created)],
										[
											"Found in",
											data.block ? (
												<span key="block" className="chip chip-ok">
													Block {data.block.height}
												</span>
											) : (
												<span key="mempool" className="chip chip-warn">
													Mempool
												</span>
											),
										],
										["Amount", btc(amount)],
										["Fees", `${data.fees ?? 0} sats`],
										["Feerate", `${data.vfeerate ?? "—"} sats/vbyte`],
										["Number of inputs", data.inputs?.length ?? 0],
										["Number of outputs", data.outputs?.length ?? 0],
									]}
								/>
							</Section>
							<Section id="box-technical" title="Technical information">
								<Rows
									rows={[
										["Virtual size", `${data.vsize ?? "—"} vbytes`],
										["Raw size", `${data.size ?? "—"} bytes`],
										["Transaction version", data.version],
										[
											"nLockTime",
											locktime < 500_000_000
												? `Block ${locktime}`
												: date(locktime),
										],
									]}
								/>
							</Section>
						</div>
						{hex.data?.data && (
							<div id="txs-tool-hex">
								<div className="box">
									<label className="box-header" htmlFor="tx-hex">
										Transaction hex
									</label>
									<textarea
										id="tx-hex"
										rows={10}
										readOnly
										value={hex.data.data}
									/>
								</div>
							</div>
						)}
						{hex.isError && (
							<div role="alert" className="msg-error">
								No transaction hex found
							</div>
						)}
					</div>
				)}
			</div>
		</div>
	);
}
