
import { Router } from "express";
import authMiddleware from "../middleware/auth.middleware";

import {
  registerPushDevice,
  deactivatePushDevice,
} from "../controllers/push-device.controller";

const router = Router();

router.use(authMiddleware);

router.post("/devices", registerPushDevice);
router.delete("/devices", deactivatePushDevice);

export default router;
