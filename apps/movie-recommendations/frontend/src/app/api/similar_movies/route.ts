import { NextResponse } from "next/server";
import { SHAPED_API_ENDPOINTS } from "@/constants/shaped";
import { getInteractionsFromServerCookie } from "@/lib/interactions";

export async function POST(req: Request) {
  try {
    const payload = await req.json();
    
    // Get interactions from cookies
    const cookieHeader = req.headers.get('cookie') || '';
    const interactions = getInteractionsFromServerCookie(cookieHeader);
    
    console.log("/api/similar_movies called", {
      payload,
      interactionsCount: interactions.length
    });

    if (payload?.item_id) {
      const { item_id } = payload
      const res = await fetch(SHAPED_API_ENDPOINTS.QUERY_V2, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": process.env.SHAPED_API_KEY ?? "",
        },
        body: JSON.stringify({
          query: `SELECT *
                    FROM similarity(
                      embedding_ref='collaborative_embedding',
                      encoder='precomputed_item',
                      input_item_id='$item_id',
                      limit=100
                    )
                  REORDER BY exploration(0.5)
                  LIMIT 20`,
          parameters: {
            item_id
          },
          return_metadata: true,
        }),
      });

      if (!res.ok) {
        console.error(`Shaped API error: ${res.status} ${res.statusText}`);
        const errorText = await res.text();
        console.error("Shaped API error response:", errorText);
        return NextResponse.json({ ok: false, error: `Shaped API error: ${res.status}` }, { status: 400 });
      }

      const data = await res.json();
      console.log("Shaped API response:", data);
      return NextResponse.json({ ok: true, data }, { status: 202 });
    } else {
        return NextResponse.json({ ok: false, error: "Bad request: item_id is missing" }, { status: 400 });
    }
  } catch (err) {
    console.error("similar_items route error:", err);
    return NextResponse.json(
      { error: "Failed to get similar items" },
      { status: 400 }
    );
  }
}
