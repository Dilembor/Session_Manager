import { lazy } from "react";

export const DatabaseStartup = lazy(() => import("./ui/DatabaseStartup.tsx"));

export { settingsApi } from "./api/settingsApi.ts";
export {
	THEMES,
	THEME_DEFINITIONS,
	applyTheme,
	getNextTheme,
	getThemeColorScheme,
	getThemeDefinition,
	getThemeToggleIcon,
	getThemesForSystem,
	isDarkTheme,
	normalizeTheme,
} from "./model/theme.ts";
