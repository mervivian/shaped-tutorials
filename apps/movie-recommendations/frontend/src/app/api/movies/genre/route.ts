import { NextResponse } from "next/server";
import { SHAPED_API_ENDPOINTS } from "@/constants/shaped";

const token = process.env.SHAPED_API_KEY ?? "";

const VALID_GENRES = [
  "Action",
  "Adventure",
  "Animation",
  "Childrens",
  "Comedy",
  "Crime",
  "Documentary",
  "Drama",
  "Fantasy",
  "Film_Noir",
  "Horror",
  "Musical",
  "Mystery",
  "Romance",
  "Sci-Fi",
  "Thriller",
  "War",
  "Western",
];

export async function POST(req: Request) {
  try {
    const payload = await req.json();
    const genre = payload?.genre;

    const cookieHeader = req.headers.get("cookie") || "";
    const cookies = cookieHeader.split(";").reduce((acc, cookie) => {
      const [name, value] = cookie.trim().split("=");
      if (name) acc[name] = value;
      return acc;
    }, {} as Record<string, string>);

    const userId = cookies["movie_app_user_id"] || null;

    if (!genre || typeof genre !== 'string') {
      return NextResponse.json(
        { ok: false, error: "Bad request: genre is required and must be a string" },
        { status: 400 }
      );
    }

    if (!VALID_GENRES.includes(genre)) {
      return NextResponse.json(
        { ok: false, error: `Genre ${genre} not in dataset. Valid genres: ${VALID_GENRES.join(', ')}` },
        { status: 400 }
      );
    }

    // Call Shaped API
    const response = await fetch(SHAPED_API_ENDPOINTS.QUERY_V2, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": token,
      },
      body: JSON.stringify({
        return_metadata: true,
        query: `SELECT * 
          FROM filter(where='$filter_predicate') 
          ORDER BY score(
            expression='0.4 * click_through_rate +\
              0.6 * cosine_similarity(pooled_text_encoding(\
                user.recent_interactions, pool_fn=''mean'', embedding_ref="description_content_embedding"\
              ), text_encoding(\
                item, embedding_ref="description_content_embedding"\
              ))', input_user_id='$user_id') 
          LIMIT 20`, 
        parameters: {
          filter_predicate: `array_has_any(genres, ['${genre}'])`,
          user_id: userId ?? ''
        },
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      console.error(`Error fetching ${genre} movies:`, response.status, response.statusText, text);
      return NextResponse.json(
        { ok: false, error: `Shaped API error (${response.status}): ${text}` },
        { status: response.status }
      );
    }

    const data = await response.json();

    // Debug logging for type errors
    if (!data.results) {
      console.error(`DEBUG: Shaped API response missing 'results' field for genre ${genre}. Response structure:`, JSON.stringify(data, null, 2));
      return NextResponse.json(
        { ok: false, error: "Invalid API response: missing 'results' field" },
        { status: 500 }
      );
    }

    if (!Array.isArray(data.results)) {
      console.error(`DEBUG: Shaped API 'results' is not an array for genre ${genre}. Type:`, typeof data.results, "Value:", JSON.stringify(data.results, null, 2));
      return NextResponse.json(
        { ok: false, error: "Invalid API response: 'results' is not an array" },
        { status: 500 }
      );
    }

    // Validate that items have expected structure
    const invalidItems = data.results.filter((item: any) => {
      if (!item || (!item.id && !item.item_id)) {
        console.error(`DEBUG: Item missing id/item_id for genre ${genre}:`, JSON.stringify(item, null, 2));
        return true;
      }
      if (!item.metadata || typeof item.metadata !== 'object') {
        console.error(`DEBUG: Item missing or invalid metadata for genre ${genre}:`, JSON.stringify(item, null, 2));
        return true;
      }
      return false;
    });

    if (invalidItems.length > 0) {
      console.error(`DEBUG: Found ${invalidItems.length} items with invalid structure out of ${data.results.length} total items for genre ${genre}`);
    }

    return NextResponse.json({ ok: true, results: data.results }, { status: 200 });
  } catch (error) {
    console.error(`Error in /api/movies/genre:`, error);
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}

