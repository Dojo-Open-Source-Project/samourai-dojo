import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { type FormEvent, useEffect, useState } from "react";
import { api } from "../api";
import { adminToken, saveTokens } from "../auth";
import { Icon } from "../Icon";
import { Masthead } from "../Masthead";
import { errorMessage, Qr } from "../ui";

export const Route = createFileRoute("/")({ component: LoginPage });
function LoginPage() {
	const navigate = useNavigate();
	const [error, setError] = useState("");
	const [key, setKey] = useState("");
	const [avatarFailed, setAvatarFailed] = useState(false);
	const auth47 = useQuery({
		queryKey: ["auth47-uri"],
		queryFn: ({ signal }) => api.auth47Uri(signal),
		retry: false,
	});
	const nonce = auth47.data?.data?.nonce;
	const status = useQuery({
		queryKey: ["auth47-status", nonce],
		queryFn: ({ signal }) => api.auth47Status(nonce ?? "", signal),
		enabled: Boolean(nonce),
		refetchInterval: (query) =>
			query.state.data?.authorizations ? false : 2000,
	});
	useEffect(() => {
		if (status.data?.authorizations) {
			saveTokens(status.data.authorizations);
			void navigate({ to: "/dmt/" });
		}
	}, [status.data, navigate]);
	const login = useMutation({
		mutationFn: api.login,
		onSuccess: (response) => {
			if (!adminToken(response.authorizations.access_token)) {
				setError("You must sign in with the admin key");
				return;
			}
			saveTokens(response.authorizations);
			void navigate({ to: "/dmt/" });
		},
		onError: (error) => setError(errorMessage(error)),
	});
	function submit(event: FormEvent) {
		event.preventDefault();
		if (!key) {
			setError("Enter your admin key.");
			return;
		}
		setError("");
		login.mutate(key);
	}
	const uri = auth47.data?.data?.uri;
	const paymentCode = auth47.data?.data?.paymentCode;
	return (
		<>
			<Masthead />
			<main className="login">
				<div className="signin">
					<h1>Sign in</h1>
					<p className="box-context">
						Connect to your Dojo with your admin key.
					</p>
					<form onSubmit={submit}>
						<label htmlFor="apikey">Admin key</label>
						<input
							type="password"
							id="apikey"
							autoComplete="current-password"
							aria-invalid={Boolean(error)}
							aria-describedby={error ? "signin-error" : undefined}
							value={key}
							onChange={(e) => {
								setError("");
								setKey(e.target.value);
							}}
						/>
						{error && (
							<p id="signin-error" role="alert">
								{error}
							</p>
						)}
						<button
							className="btn btn-primary"
							type="submit"
							disabled={login.isPending}
						>
							{login.isPending ? "Connecting…" : "Connect"} <Icon name="next" />
						</button>
					</form>
					{uri && (
						<div className="auth47">
							<Qr value={uri}>
								{paymentCode && !avatarFailed ? (
									<img
										src={`http://paynym25chftmsywv4v2r67agbrr62lcxagsf4tymbzpeeucucy2ivad.onion/${encodeURIComponent(paymentCode)}/avatar`}
										alt="PayNym avatar"
										onError={() => setAvatarFailed(true)}
									/>
								) : (
									<img src="/admin/icons/dojo.svg" alt="" />
								)}
							</Qr>
							<div>
								<h2>Or use Auth47</h2>
								<p>Scan this code with your wallet to sign in.</p>
								{status.isError && (
									<p role="alert">{errorMessage(status.error)}</p>
								)}
							</div>
						</div>
					)}
				</div>
				<img
					className="node-print"
					src="/admin/node.webp"
					width="900"
					height="600"
					alt=""
				/>
			</main>
		</>
	);
}
