
import { Router } from "express";
import authMiddleware from "../middleware/auth.middleware";

import {
  getProfile,
  updateProfile,
  changePassword,
  getMyFavorites,
  saveFavorite,
  removeFavorite,
} from "../controllers/profile.controller";

import {
  getNotificationSettings,
  updateNotificationSettings,
  getMyInterests,
  createInterest,
  deleteInterest,
} from "../controllers/notification.controller";

const router = Router();

router.use(authMiddleware);

router.get("/", getProfile);
router.patch("/", updateProfile);
router.patch("/password", changePassword);

// Candidate saved PGs
router.get("/favorites", getMyFavorites);
router.post("/favorites/:listingId", saveFavorite);
router.delete("/favorites/:listingId", removeFavorite);

// Notification preferences
router.get("/notification-settings", getNotificationSettings);
router.patch("/notification-settings", updateNotificationSettings);

// Candidate locality interests
router.get("/interests", getMyInterests);
router.post("/interests", createInterest);
router.delete("/interests/:id", deleteInterest);

export default router;
