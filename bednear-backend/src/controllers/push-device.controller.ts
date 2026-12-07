
import { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../config/prisma";
import { AuthenticatedRequest } from "../middleware/auth.middleware";
import { asyncHandler } from "../utils/async-handler";

function getUserId(req: Request) {
  return (req as AuthenticatedRequest).userId;
}

// POST /api/v1/notifications/devices
export const registerPushDevice = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        message: "Please log in again.",
      });
    }

    const data = z.object({
      fcmToken: z.string().min(1).max(5000),
      platform: z.enum(["android"]).default("android"),
    }).strict().parse(req.body);

    const user = await prisma.user.findFirst({
      where: {
        id: userId,
        isActive: true,
      },
      select: { id: true },
    });

    if (!user) {
      return res.status(403).json({
        message: "Active account required.",
      });
    }

    const device = await prisma.pushDevice.upsert({
      where: {
        fcmToken: data.fcmToken,
      },
      create: {
        userId,
        fcmToken: data.fcmToken,
        platform: data.platform,
        isActive: true,
        lastSeenAt: new Date(),
      },
      update: {
        userId,
        platform: data.platform,
        isActive: true,
        lastSeenAt: new Date(),
      },
    });

    return res.status(200).json({
      message: "FCM device registered successfully.",
      device: {
        id: device.id,
        platform: device.platform,
        isActive: device.isActive,
      },
    });
  }
);

// DELETE /api/v1/notifications/devices
export const deactivatePushDevice = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        message: "Please log in again.",
      });
    }

    const data = z.object({
      fcmToken: z.string().min(1).max(5000),
    }).strict().parse(req.body);

    const result = await prisma.pushDevice.updateMany({
      where: {
        userId,
        fcmToken: data.fcmToken,
      },
      data: {
        isActive: false,
      },
    });

    return res.json({
      message: "FCM device deactivated.",
      deactivated: result.count > 0,
    });
  }
);
