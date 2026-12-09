import { NextResponse } from "next/server";
import { getAuthSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET /api/service-packages?professionalId=...
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const professionalId = searchParams.get("professionalId");
    const dashboard = searchParams.get("dashboard") === "true";

    let professionalIdToUse = professionalId;

    if (dashboard) {
      const session = await getAuthSession();
      if (!session?.user?.id) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      professionalIdToUse = session.user.id;
    }

    if (!professionalIdToUse) {
      return NextResponse.json({ error: "Professional ID is required" }, { status: 400 });
    }

    const packages = await prisma.servicePackage.findMany({
      where: { professionalId: professionalIdToUse },
      include: {
        services: {
          include: {
            service: true
          }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    return NextResponse.json(packages);
  } catch (error) {
    console.error("Error fetching service packages:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

// POST /api/service-packages
export async function POST(req: Request) {
  try {
    const session = await getAuthSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!["PROFESSIONAL", "ADMIN", "SUPER_ADMIN"].includes(session.user.role || "")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const { name, description, price, serviceIds } = body;

    const parsedPrice = Number.parseFloat(String(price));
    if (typeof name !== "string" || !name.trim() || !Number.isFinite(parsedPrice) || parsedPrice < 0 || !Array.isArray(serviceIds) || serviceIds.length === 0) {
      return NextResponse.json({ error: "Missing or invalid required fields" }, { status: 400 });
    }

    const ownedServices = await prisma.professionalService.findMany({
      where: {
        id: { in: serviceIds },
        professionalId: session.user.id,
      },
      select: { id: true },
    });
    if (ownedServices.length !== new Set(serviceIds).size) {
      return NextResponse.json({ error: "One or more services do not belong to your studio" }, { status: 403 });
    }

    const servicePackage = await prisma.servicePackage.create({
      data: {
        name: name.trim(),
        description,
        totalPrice: parsedPrice,
        professionalId: session.user.id,
        services: {
          create: Array.from(new Set<string>(serviceIds)).map((id: string) => ({
            professionalServiceId: id
          }))
        }
      },
      include: {
        services: {
          include: {
            service: true
          }
        }
      }
    });

    return NextResponse.json(servicePackage, { status: 201 });
  } catch (error) {
    console.error("Error creating service package:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
