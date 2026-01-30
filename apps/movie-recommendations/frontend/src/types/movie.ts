export interface Movie {
  id: string;
  metadata: {
    movie_title: string;
    release_datetime?: string | null;
    imdbId: string | null;
    interaction_count: number;
    genres: string[];
    poster_url?: string | null;
    imdb_url: string;
    description?: string | null;
    interests?: string[] | null;
    cast?: string[] | null;
    directors?: string[] | null;
    writers?: string[] | null;
    item_id: string;
  }
}

export interface MovieCardProps {
  movie: Movie;
}
