import { type ReactNode, useLayoutEffect, useState } from "react";
import { Icon } from "./Icon";

const themeIcons = { system: "monitor", light: "sun", dark: "moon" } as const;
type Theme = keyof typeof themeIcons;

function ThemePicker() {
	const [theme, setTheme] = useState<Theme>(() => {
		const saved = localStorage.getItem("dojo-theme");
		return saved === "light" || saved === "dark" ? saved : "system";
	});

	useLayoutEffect(() => {
		const root = document.documentElement;
		if (theme !== "system") {
			root.dataset.theme = theme;
			return;
		}
		const system = window.matchMedia("(prefers-color-scheme: dark)");
		function applySystemTheme() {
			root.dataset.theme = system.matches ? "dark" : "light";
		}
		applySystemTheme();
		system.addEventListener("change", applySystemTheme);
		return () => system.removeEventListener("change", applySystemTheme);
	}, [theme]);

	return (
		<div className="theme-picker icon-btn">
			<Icon name={themeIcons[theme]} />
			<select
				aria-label="Theme"
				title={`Change theme (currently ${theme})`}
				value={theme}
				onChange={(event) => {
					const choice = event.target.value as Theme;
					localStorage.setItem("dojo-theme", choice);
					setTheme(choice);
				}}
			>
				<option value="system">System</option>
				<option value="light">Light</option>
				<option value="dark">Dark</option>
			</select>
		</div>
	);
}

export function Masthead({
	children,
	version,
	logout,
}: {
	children?: ReactNode;
	version?: string;
	logout?: () => void;
}) {
	return (
		<header>
			<div className="masthead">
				<div className="brand">
					<img src="/admin/icons/dojo.svg" width="44" height="44" alt="" />
					Dojo
					<div className="product">
						Maintenance Tool{version && <small>v{version}</small>}
					</div>
				</div>
				{children}
				<div className="utilities">
					<ThemePicker />
					{logout && (
						<button
							type="button"
							className="icon-btn"
							title="Sign out"
							aria-label="Sign out"
							onClick={logout}
						>
							<Icon name="logout" />
						</button>
					)}
				</div>
			</div>
		</header>
	);
}
