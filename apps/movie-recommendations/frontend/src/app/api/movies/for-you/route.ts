import { NextResponse } from "next/server";
import { SHAPED_API_ENDPOINTS } from "@/constants/shaped";
import { getInteractionsFromServerCookie } from "@/lib/interactions";

const token = process.env.SHAPED_API_KEY ?? "";

export async function POST(req: Request) {
  try {
    // Get interactions from cookies
    const cookieHeader = req.headers.get('cookie') || '';
    const interactions = getInteractionsFromServerCookie(cookieHeader);
    
    // Get userId from cookies
    const cookies = cookieHeader.split(';').reduce((acc, cookie) => {
      const [name, value] = cookie.trim().split('=');
      acc[name] = value;
      return acc;
    }, {} as Record<string, string>);
    const userId = cookies['movie_app_user_id'] || null;

    const shapedRequestBody = {
      return_metadata: true,
      query: `SELECT * FROM similarity(
                embedding_ref="collaborative_embedding",
                limit=50, 
                encoder='interaction_round_robin',
                input_user_id='$user_id'
              ), column_order(
                columns='_derived_interaction_count desc'
              )
              ORDER BY score(expression='click_through_rate', input_user_id='$user_id')`,
      parameters: {
        user_id: userId
      }
    };

    console.log("Shaped API request payload:", shapedRequestBody);

    // Call Shaped API
    const response = await fetch(SHAPED_API_ENDPOINTS.QUERY_V2, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": token,
      },
      body: JSON.stringify(shapedRequestBody),
    });

    if (!response.ok) {
      const text = await response.text();
      console.error(`Shaped API error (${response.status}):`, text);
      return NextResponse.json(
        { ok: false, error: `Shaped API error (${response.status}): ${text}` },
        { status: response.status }
      );
    }

    const data = await response.json();
    console.log({data})

    // Debug logging for type errors
    if (!data.results) {
      console.error("DEBUG: Shaped API response missing 'results' field. Response structure:", JSON.stringify(data, null, 2));
      return NextResponse.json(
        { ok: false, error: "Invalid API response: missing 'results' field" },
        { status: 500 }
      );
    }

    if (!Array.isArray(data.results)) {
      console.error("DEBUG: Shaped API 'results' is not an array. Type:", typeof data.results, "Value:", JSON.stringify(data.results, null, 2));
      return NextResponse.json(
        { ok: false, error: "Invalid API response: 'results' is not an array" },
        { status: 500 }
      );
    }

    // Validate that items have expected structure
    const invalidItems = data.results.filter((item: any) => {
      if (!item || (!item.id && !item.item_id)) {
        console.error("DEBUG: Item missing id/item_id:", JSON.stringify(item, null, 2));
        return true;
      }
      if (!item.metadata || typeof item.metadata !== 'object') {
        console.error("DEBUG: Item missing or invalid metadata:", JSON.stringify(item, null, 2));
        return true;
      }
      return false;
    });

    if (invalidItems.length > 0) {
      console.error(`DEBUG: Found ${invalidItems.length} items with invalid structure out of ${data.results.length} total items`);
    }

    return NextResponse.json({ ok: true, results: data.results }, { status: 200 });
  } catch (error) {
    console.error("Error in /api/movies/for-you:", error);
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}

