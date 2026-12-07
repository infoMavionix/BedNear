
import { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../config/prisma";
import { asyncHandler } from "../utils/async-handler";
import { AuthenticatedRequest } from "../middleware/auth.middleware";

const bedInput = z.object({
  bedNumber: z.string().trim().min(1),
  status: z.enum([
    "AVAILABLE",
    "OCCUPIED",
    "RESERVED",
    "MAINTENANCE",
  ]).optional(),
  monthlyRent: z.coerce.number().int().nonnegative().nullable().optional(),
  roomId: z.string().min(1),
});

const bedUpdateInput = bedInput.omit({ roomId: true }).partial();

// --------------------------------------------------
// GET ALL OWNER BEDS
// --------------------------------------------------

export const getBeds = asyncHandler(
  async (req: Request, res: Response) => {
    const ownerId = (req as AuthenticatedRequest).userId!;

    const beds = await prisma.bed.findMany({
      where: {
        room: {
          listing: { ownerId },
        },
      },
      include: {
        room: {
          include: {
            listing: {
              select: {
                id: true,
                name: true,
                locality: true,
                city: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    return res.json({ beds });
  }
);

// --------------------------------------------------
// CREATE BED
// --------------------------------------------------

export const createBed = asyncHandler(
  async (req: Request, res: Response) => {
    const ownerId = (req as AuthenticatedRequest).userId!;
    const data = bedInput.parse(req.body);

    const room = await prisma.room.findFirst({
      where: {
        id: data.roomId,
        listing: { ownerId },
      },
      select: {
        id: true,
        capacity: true,
        monthlyRent: true,
      },
    });

    if (!room) {
      return res.status(404).json({
        message: "Room not found.",
      });
    }

    const count = await prisma.bed.count({
      where: { roomId: room.id },
    });

    if (count >= room.capacity) {
      return res.status(409).json({
        message: "Room bed capacity reached.",
      });
    }

    const bed = await prisma.bed.create({
      data: {
        bedNumber: data.bedNumber,
        status: "AVAILABLE",
        monthlyRent: data.monthlyRent ?? room.monthlyRent,
        roomId: room.id,
      },
      include: {
        room: {
          include: {
            listing: {
              select: {
                id: true,
                name: true,
                locality: true,
              },
            },
          },
        },
      },
    });

    return res.status(201).json({ bed });
  }
);

// --------------------------------------------------
// UPDATE BED + VACANCY NOTIFICATIONS
// --------------------------------------------------

export const updateBed = asyncHandler(
  async (req: Request, res: Response) => {
    const ownerId = (req as AuthenticatedRequest).userId!;
    const id = z.string().min(1).parse(req.params.id);
    const data = bedUpdateInput.parse(req.body);

    // Get existing bed and its previous status.
    const existing = await prisma.bed.findFirst({
      where: {
        id,
        room: {
          listing: { ownerId },
        },
      },
      select: {
        id: true,
        status: true,
      },
    });

    if (!existing) {
      return res.status(404).json({
        message: "Bed not found.",
      });
    }

    // Update bed.
    const bed = await prisma.bed.update({
      where: { id },
      data,
      include: {
        room: {
          include: {
            listing: {
              select: {
                id: true,
                name: true,
                locality: true,
                city: true,
                status: true,
                monthlyRent: true,
              },
            },
          },
        },
      },
    });

    // Trigger only when status changes to AVAILABLE.
    const becameAvailable =
      existing.status !== "AVAILABLE" &&
      bed.status === "AVAILABLE";

    const listing = bed.room.listing;

    if (
      becameAvailable &&
      listing.status === "PUBLISHED"
    ) {
      const rent =
        bed.monthlyRent ??
        bed.room.monthlyRent ??
        listing.monthlyRent;

      // Find candidates who saved this PG or are interested
      // in this locality and rent range.
      const candidates = await prisma.user.findMany({
        where: {
          role: "CANDIDATE",
          isActive: true,

          AND: [
            {
              OR: [
                {
                  favorites: {
                    some: {
                      listingId: listing.id,
                    },
                  },
                },
                {
                  interests: {
                    some: {
                      city: listing.city,
                      locality: listing.locality,

                      AND:
                        rent === null
                          ? []
                          : [
                              {
                                OR: [
                                  { minRent: null },
                                  { minRent: { lte: rent } },
                                ],
                              },
                              {
                                OR: [
                                  { maxRent: null },
                                  { maxRent: { gte: rent } },
                                ],
                              },
                            ],
                    },
                  },
                },
              ],
            },

            // Only create push alerts for users whose
            // push preference is enabled or not configured.
            {
              OR: [
                {
                  notificationPreference: {
                    is: null,
                  },
                },
                {
                  notificationPreference: {
                    is: {
                      pushEnabled: true,
                    },
                  },
                },
              ],
            },
          ],
        },
        select: {
          id: true,
        },
      });

      if (candidates.length > 0) {
        // Use a stable key for this bed-availability event.
        // This avoids duplicate records for the same event
        // and candidate.
        const eventKey = `bed:${bed.id}:available:${bed.updatedAt.getTime()}`;

        await prisma.notification.createMany({
          data: candidates.map((candidate) => ({
            userId: candidate.id,
            type: "BED_AVAILABLE",
            title: "A PG bed is now available!",
            message: `A bed is now available at ${listing.name}, ${listing.locality}.`,
            channel: "PUSH",
            status: "PENDING",
            dedupeKey: `${eventKey}:user:${candidate.id}`,
            data: {
              bedId: bed.id,
              listingId: listing.id,
              listingName: listing.name,
              locality: listing.locality,
              city: listing.city,
            },
          })),
          skipDuplicates: true,
        });
      }
    }

    return res.json({
      message: "Bed updated successfully.",
      bed,
    });
  }
);

// --------------------------------------------------
// DELETE BED
// --------------------------------------------------

export const deleteBed = asyncHandler(
  async (req: Request, res: Response) => {
    const ownerId = (req as AuthenticatedRequest).userId!;
    const id = z.string().min(1).parse(req.params.id);

    const bed = await prisma.bed.findFirst({
      where: {
        id,
        room: {
          listing: { ownerId },
        },
      },
      select: { id: true },
    });

    if (!bed) {
      return res.status(404).json({
        message: "Bed not found.",
      });
    }

    await prisma.bed.delete({
      where: { id },
    });

    return res.json({
      message: "Bed deleted successfully.",
    });
  }
);
