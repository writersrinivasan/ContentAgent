import { engineAvailability } from "@/lib/models";

export const dynamic = "force-dynamic";

export async function GET() {
  const availability = await engineAvailability();
  return Response.json(availability);
}
