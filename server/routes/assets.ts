import type { SystemContext } from "../modules/gameSystems/databases.ts";
import express from "express";
import { createStaticAssetDirectories } from "../modules/assets/infrastructure/staticAssetDirectories.ts";

export function createAssetsRouter({ storage }: Pick<SystemContext, "storage">) {
	const router = express.Router();
	const assetDirectories = createStaticAssetDirectories(storage);
	const STATIC_REFERENCE_ASSET_OPTIONS = {
		maxAge: "30d",
		immutable: true,
	};

	router.use("/api/images", express.static(assetDirectories.images));
	router.use(
		"/api/bestiary/tokens",
		express.static(assetDirectories.bestiaryTokens, STATIC_REFERENCE_ASSET_OPTIONS),
	);
	router.use(
		"/assets/bestiary/tokens",
		express.static(assetDirectories.bestiaryTokens, STATIC_REFERENCE_ASSET_OPTIONS),
	);
	return router;
}
