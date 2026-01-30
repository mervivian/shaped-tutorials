import { Movie } from "@/types/movie";
import { MovieSection } from "./MovieSection";
import { ErrorToast } from "./ErrorToast";
import { cookies, headers } from "next/headers";

// MovieList Component
export const MovieList = async () => {
  // Get cookies for passing to API routes
  const cookieStore = await cookies();
  const cookieHeader = cookieStore.toString();

  // Get base URL for API calls
  const headersList = await headers();
  const host = headersList.get('host') || 'localhost:3000';
  const protocol = process.env.NODE_ENV === 'production' ? 'https' : 'http';
  const baseUrl = `${protocol}://${host}`;

  let shapedApiError: string | null = null;
  let forYouMoviesFromShaped: Movie[] = [];

  try {
    // Get FOR_YOU movies from API route
    const response = await fetch(`${baseUrl}/api/movies/for-you`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Cookie": cookieHeader,
      },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: "Unknown error" }));
      shapedApiError = errorData.error || `API error (${response.status})`;
    } else {
      const data = await response.json();
      if (data.ok && Array.isArray(data.results)) {
        // Type guard: validate that results match Movie type
        const validMovies = data.results.filter((item: any): item is Movie => {
          if (!item || typeof item !== 'object') {
            console.error("DEBUG: Invalid movie item (not an object):", JSON.stringify(item, null, 2));
            return false;
          }
          if (!item.id || typeof item.id !== 'string') {
            console.error("DEBUG: Movie missing or invalid id:", JSON.stringify(item, null, 2));
            return false;
          }
          if (!item.metadata || typeof item.metadata !== 'object') {
            console.error("DEBUG: Movie missing or invalid metadata:", JSON.stringify(item, null, 2));
            return false;
          }
          return true;
        });
        forYouMoviesFromShaped = validMovies;
      } else {
        console.error("DEBUG: Invalid response structure from /api/movies/for-you:", JSON.stringify(data, null, 2));
        shapedApiError = "Invalid response from API";
      }
    }
  } catch (error) {
    console.error("Error fetching from /api/movies/for-you:", error);
    shapedApiError =
      error instanceof Error ? error.message : "Unknown error";
  }

  let trendingMovies: Movie[] = [];

  try {
    // Get top10 movies from API route
    const trendingRes = await fetch(`${baseUrl}/api/movies/trending`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieHeader,
      },
    });

    if (!trendingRes.ok) {
      const errorData = await trendingRes.json().catch(() => ({ error: "Unknown error" }));
      shapedApiError = errorData.error || `API error (${trendingRes.status})`;
    } else {
      const data = await trendingRes.json();
      if (data.ok && Array.isArray(data.results)) {
        // Type guard: validate that results match Movie type
        const validMovies = data.results.filter((item: any): item is Movie => {
          if (!item || typeof item !== 'object') {
            console.error("DEBUG: Invalid movie item (not an object):", JSON.stringify(item, null, 2));
            return false;
          }
          if (!item.id || typeof item.id !== 'string') {
            console.error("DEBUG: Movie missing or invalid id:", JSON.stringify(item, null, 2));
            return false;
          }
          if (!item.metadata || typeof item.metadata !== 'object') {
            console.error("DEBUG: Movie missing or invalid metadata:", JSON.stringify(item, null, 2));
            return false;
          }
          return true;
        });
        trendingMovies = validMovies;
      } else {
        console.error("DEBUG: Invalid response structure from /api/movies/trending:", JSON.stringify(data, null, 2));
        shapedApiError = "Invalid response from API";
      }
    }
  } catch (error) {
    console.error("Error fetching from /api/movies/trending:", error);
    shapedApiError =
      error instanceof Error ? error.message : "Unknown error";
  }

  // Ensure consistent ordering for hydration
  const genres = [
    "Action",
    "Adventure",
    "Animation",
    "Comedy",
    "Crime",
    "Drama",
    "Fantasy",
    "Horror",
    "Mystery",
    "Romance",
    "Sci-Fi",
    "Thriller",
    "War",
    "Western",
  ];

  async function getRecommendationsForGenre(genre: string): Promise<Movie[]> {
    try {
      const response = await fetch(`${baseUrl}/api/movies/genre`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ genre }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: "Unknown error" }));
        console.error(
          `Error fetching ${genre} movies:`,
          response.status,
          errorData.error || response.statusText
        );
        return [];
      }

      const data = await response.json();

      if (data.ok && Array.isArray(data.results)) {
        // Type guard: validate that results match Movie type
        const validMovies = data.results.filter((item: any): item is Movie => {
          if (!item || typeof item !== 'object') {
            console.error(`DEBUG: Invalid movie item for genre ${genre} (not an object):`, JSON.stringify(item, null, 2));
            return false;
          }
          if (!item.id || typeof item.id !== 'string') {
            console.error(`DEBUG: Movie missing or invalid id for genre ${genre}:`, JSON.stringify(item, null, 2));
            return false;
          }
          if (!item.metadata || typeof item.metadata !== 'object') {
            console.error(`DEBUG: Movie missing or invalid metadata for genre ${genre}:`, JSON.stringify(item, null, 2));
            return false;
          }
          return true;
        });
        return validMovies;
      } else {
        console.error(`DEBUG: Invalid response structure from /api/movies/genre for ${genre}:`, JSON.stringify(data, null, 2));
        return [];
      }
    } catch (error) {
      console.error(`Error fetching ${genre} movies:`, error);
      return [];
    }
  }

  // Fetch genre recommendations for all genres
  const genreRecommendations = await Promise.allSettled(
    genres.map(async (genre) => ({
      genre,
      movies: await getRecommendationsForGenre(genre),
    }))
  );

  // Convert to a map for easy access
  const genreMoviesMap: Record<string, Movie[]> = {};
  genreRecommendations.forEach((result) => {
    if (result.status === "fulfilled") {
      genreMoviesMap[result.value.genre] = result.value.movies;
    }
  });

  return (
    <>
      {/** Error toast will trigger on the client via useEffect in ErrorToast */}
      {shapedApiError ? <ErrorToast message={shapedApiError} /> : null}

      {/* For You Section - Horizontal Scroll */}
      <MovieSection
        title="For You"
        movies={forYouMoviesFromShaped}
        infoTitle="Personalized Recommendations"
        infoDescription="Your personalized feed uses collaborative filtering trained on ALS embeddings. It finds movies that users with similar taste enjoyed, then ranks them by predicted click-through rate. This combines the wisdom of similar users with engagement prediction for highly relevant recommendations."
        infoCode={`{
  query: \`SELECT * FROM similarity(
    embedding_ref="collaborative_embedding", 
    entity_type="items",
    limit=50, 
    encoder='interaction_round_robin',
    input_user_id='$user_id'
  ), column_order(
    columns='_derived_interaction_count desc'
  )
  ORDER BY score(expression='click_through_rate', input_user_id='$user_id')\`,
  parameters: {
    user_id: 'user_123'
  }
}`}
      />

      <MovieSection
        title="Top 10 movies"
        movies={trendingMovies}
        infoTitle="Top 10 Most Popular Movies"
        infoDescription="These are the most popular movies in our catalog based on overall engagement. We rank by popularity, then apply a personalized scoring layer that adjusts based on your preferences to ensure variety and relevance."
        infoCode={`{
  query: \`SELECT * FROM column_order(
    columns='_derived_popular_rank ASC', 
    limit=50
  )
  ORDER BY score(
    expression='(click_through_rate - 1)', 
    input_user_id='$user_id', 
    input_interactions_item_ids='$interaction_item_ids'
  )
  LIMIT 10\`,
  parameters: {
    user_id: 'user_123',
    interaction_item_ids: []
  }
}`}
      />

      {/* Genre Sections */}
      {genres.map((genre) => {
        const genreMovies = genreMoviesMap[genre] || [];
        if (genreMovies.length === 0) {
          return null;
        }

        return (
          <MovieSection
            key={genre}
            title={genre}
            movies={genreMovies}
            infoTitle={`${genre} movies`}
            infoDescription={`These ${genre} movies are ranked using a hybrid scoring approach: 70% predicted click-through rate (engagement likelihood) + 30% content similarity to your recently watched movies. This ensures you get popular ${genre} films that match your taste.`}
            infoCode={`{
  query: \`SELECT * 
    FROM filter(where='$filter_predicate') 
    ORDER BY score(
      expression='0.7 * click_through_rate + 0.3 * cosine_similarity(
        pooled_text_encoding(
          user.recent_interactions, 
          pool_fn=''mean'', 
          embedding_ref="description_content_embedding"
        ), 
        text_encoding(
          item, 
          embedding_ref="description_content_embedding"
        )
      )', 
      input_user_id='$user_id'
    ) 
    LIMIT 20\`,
  parameters: {
    filter_predicate: \`array_has_any(genres, ['${genre}'])\`,
    user_id: 'user_123'
  }
}`}
          />
        );
      })}
    </>
  );
};
