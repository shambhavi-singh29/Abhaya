import express from "express";
import { getAllHelplines, recommendHelplines } from "../utils/rag.js";

const router = express.Router();

router.get("/helplines", (req, res) => {
  const { ageGroup, topic, state, query } = req.query;
  const all = getAllHelplines();
  const recommended =
    ageGroup || topic || state || query
      ? recommendHelplines({ ageGroup, topic, state }, query || "")
      : all.filter((h) => h.pinnedOnLanding);

  return res.json({
    pinned: all.filter((h) => h.pinnedOnLanding),
    recommended,
    all
  });
});

export default router;
