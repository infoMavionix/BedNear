
import { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../config/prisma";
import { AuthenticatedRequest } from "../middleware/auth.middleware";
import { asyncHandler } from "../utils/async-handler";

function getUserId(req: Request): string | undefined {
  return (req as AuthenticatedRequest).userId;
}

async function validateCandidate(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, isActive: true },
  });

  return !!user && user.isActive && user.role === "CANDIDATE";
}

// GET /profile/notification-settings
export const getNotificationSettings = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ message: "Please log in again." });
    }

    const settings = await prisma.notificationPreference.upsert({
      where: { userId },
      create: { userId },
      update: {},
    });

    return res.json({ settings });
  }
);

// PATCH /profile/notification-settings
export const updateNotificationSettings = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ message: "Please log in again." });
    }

    const data = z.object({
      whatsappEnabled: z.boolean().optional(),
      smsEnabled: z.boolean().optional(),
      pushEnabled: z.boolean().optional(),
    }).strict().refine(
      (value) => Object.keys(value).length > 0,
      { message: "Provide at least one setting to update." }
    ).parse(req.body);

    const settings = await prisma.notificationPreference.upsert({
      where: { userId },
      create: {
        userId,
        ...data,
        whatsappOptInAt: data.whatsappEnabled ? new Date() : null,
        smsOptInAt: data.smsEnabled ? new Date() : null,
      },
      update: {
        ...data,
        ...(data.whatsappEnabled !== undefined && {
          whatsappOptInAt: data.whatsappEnabled ? new Date() : null,
        }),
        ...(data.smsEnabled !== undefined && {
          smsOptInAt: data.smsEnabled ? new Date() : null,
        }),
      },
    });

    return res.json({
      message: "Notification settings updated successfully.",
      settings,
    });
  }
);

// GET /profile/interests
export const getMyInterests = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ message: "Please log in again." });
    }

    if (!(await validateCandidate(userId))) {
      return res.status(403).json({
        message: "Only active candidates can manage locality interests.",
      });
    }

    const interests = await prisma.userInterest.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });

    return res.json({ interests });
  }
);

// POST /profile/interests
export const createInterest = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ message: "Please log in again." });
    }

    if (!(await validateCandidate(userId))) {
      return res.status(403).json({
        message: "Only active candidates can manage locality interests.",
      });
    }

    const data = z.object({
      locality: z.string().trim().min(2).max(100),
      city: z.string().trim().min(2).max(100).default("Bengaluru"),
      minRent: z.number().int().nonnegative().nullable().optional(),
      maxRent: z.number().int().nonnegative().nullable().optional(),
    }).strict().refine(
      (value) =>
        value.minRent == null ||
        value.maxRent == null ||
        value.minRent <= value.maxRent,
      { message: "Minimum rent cannot exceed maximum rent." }
    ).parse(req.body);

    const interest = await prisma.userInterest.upsert({
      where: {
        userId_city_locality: {
          userId,
          city: data.city,
          locality: data.locality,
        },
      },
      create: {
        userId,
        ...data,
      },
      update: {
        minRent: data.minRent,
        maxRent: data.maxRent,
      },
    });

    return res.status(200).json({
      message: "Locality interest saved successfully.",
      interest,
    });
  }
);

// DELETE /profile/interests/:id
export const deleteInterest = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ message: "Please log in again." });
    }

    if (!(await validateCandidate(userId))) {
      return res.status(403).json({
        message: "Only active candidates can manage locality interests.",
      });
    }

    const id = z.string().min(1).parse(req.params.id);

    const result = await prisma.userInterest.deleteMany({
      where: { id, userId },
    });

    if (result.count === 0) {
      return res.status(404).json({ message: "Interest not found." });
    }

    return res.json({ message: "Locality interest removed successfully." });
  }
);
