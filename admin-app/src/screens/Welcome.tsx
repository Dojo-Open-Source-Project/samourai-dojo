export function WelcomeScreen() {
	return (
		<div id="welcome">
			<h1>Maintenance help</h1>
			<p className="box-context">
				Use the Dojo Maintenance Tool to monitor your node, connect wallets and
				manage tracking.
			</p>
			<h2 className="box-header">Monitoring</h2>
			<dl>
				<dt>Dojo status</dt>
				<dd>
					Compare the latest block on your full node, indexer and tracker.
					Status refreshes every minute.
				</dd>
				<dt>PushTx</dt>
				<dd>
					Check transactions pushed through your Dojo and review scheduled
					transactions.
				</dd>
			</dl>
			<h2 className="box-header">Wallet access</h2>
			<dl>
				<dt>Pairing</dt>
				<dd>Scan the pairing code with your wallet to connect to your Dojo.</dd>
				<dt>API keys</dt>
				<dd>
					Create a key for another user. Select its label to show the pairing
					code for that key.
				</dd>
			</dl>
			<h2 className="box-header">Tracking tools</h2>
			<dl>
				<dt>XPUBs and addresses</dt>
				<dd>
					Check whether your Dojo tracks a key or address. Import it to start
					tracking or rescan its full history.
				</dd>
				<dt>Transactions</dt>
				<dd>
					Look up a transaction by ID to see whether it’s in a block or your
					node’s mempool.
				</dd>
				<dt>Block rescan</dt>
				<dd>
					Rescan a small range of blocks. For longer periods, rescan the XPUB or
					address instead.
				</dd>
			</dl>
			<h2 className="box-header">Community support</h2>
			<p>
				Join the{" "}
				<a href="https://t.me/samourai_dojo" target="_blank" rel="noreferrer">
					Dojo
				</a>{" "}
				or{" "}
				<a href="https://t.me/SamouraiWallet" target="_blank" rel="noreferrer">
					Samourai Wallet
				</a>{" "}
				chat on Telegram.
			</p>
		</div>
	);
}
