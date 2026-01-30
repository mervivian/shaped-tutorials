"use client";

import { useState, useMemo, useEffect } from "react";
import { Search, InfoIcon } from "lucide-react";
import debounce from "lodash/debounce";
import { useUserId } from "@/hooks/useUserId";
import { Movie } from "@/types/movie";
import { MovieCard } from "./MovieCard";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export const SearchDialog = () => {
  const [open, setOpen] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(false);
  const { userId } = useUserId();

  const searchMovies = async (query: string) => {
    if (!query.trim() || !userId) {
      setMovies([]);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          return_metadata: "true",
          explain: true,
          // user_id: userId,
          // limit: 10,
          text_query: query,
          "config": {
            "exploration_factor": 0,
            "diversity_factor": 0,
            diversity_attributes: [],
            "limit": 50
        }
        }),
      });

      const data = await response.json();
      
      if (data.ok && data.data?.results) {
        // Transform to Movie type - keep the nested metadata structure
        const transformedMovies: Movie[] = data.data.results
          .filter((item: any) => item && item.id && item.metadata) // Filter out invalid items
          .map((item: any) => ({
            id: item.id,
            metadata: {
              title: item.metadata?.title || 'Untitled',
              release_date: item.metadata?.release_date || null,
              genres: Array.isArray(item.metadata?.genres) 
                ? item.metadata.genres 
                : (item.metadata?.genres ? [String(item.metadata.genres)] : []),
              poster_url: Array.isArray(item.metadata?.poster_url) 
                ? item.metadata.poster_url 
                : (item.metadata?.poster_url ? [item.metadata.poster_url] : null),
              imdb_url: item.metadata?.imdb_url || "",
              description: item.metadata?.description || null,
              interests: item.metadata?.interests || null,
              cast: item.metadata?.cast || null,
              directors: item.metadata?.directors || null,
              writers: item.metadata?.writers || null,
            }
          }));
        console.log(transformedMovies)
        setMovies(transformedMovies);
      } else {
        setMovies([]);
      }
    } catch (error) {
      console.error("Error searching movies:", error);
      setMovies([]);
    } finally {
      setLoading(false);
    }
  };

  // Create debounced search function
  const debouncedSearch = useMemo(
    () => debounce(searchMovies, 1000),
    [userId]
  );

  // Cleanup debounced function on unmount
  useEffect(() => {
    return () => {
      debouncedSearch.cancel();
    };
  }, [debouncedSearch]);

  // Trigger search when input changes
  useEffect(() => {
    debouncedSearch(searchInput);
  }, [searchInput, debouncedSearch]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchInput(e.target.value);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="max-w-[720px] mb-8">
          <Search className="mr-2 h-4 w-4" />
          Search for your favourite movie
        </Button>
      </DialogTrigger>
      <DialogContent className="!w-[95vw] !max-w-[95vw] sm:!max-w-4xl lg:!max-w-6xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between gap-2">
            <DialogTitle>Search Movies</DialogTitle>
            <Dialog>
              <Tooltip>
                <DialogTrigger asChild>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label="Search info"
                      className="text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <InfoIcon className="size-5" />
                    </button>
                  </TooltipTrigger>
                </DialogTrigger>
                <TooltipContent side="left">More info</TooltipContent>
              </Tooltip>
              <DialogContent className="sm:max-w-2xl md:max-w-3xl">
                <DialogHeader>
                  <DialogTitle>Hybrid Search</DialogTitle>
                  <DialogDescription>
                    <span className="break-words text-pretty">
                      Search uses a hybrid approach combining vector search and keyword search. We search across movie titles, descriptions, and cast using semantic embeddings (vector search) and exact keyword matching (lexical search). Results are weighted: 35% title relevance, 35% keyword match, 20% description match, and 10% cast match.
                    </span>
                  </DialogDescription>
                </DialogHeader>
                <div className="mt-2 rounded-md bg-muted p-4 text-sm max-w-full overflow-x-auto">
                  <pre className="whitespace-pre text-left font-mono min-w-0">
                    {`{
  query: \`SELECT * 
    FROM text_search(
      name='desc',
      query=$text_query, 
      mode='vector', 
      text_embedding_ref='description_content_embedding'
    ),
    text_search(
      name='cast', 
      query=$text_query, 
      mode='vector', 
      text_embedding_ref='personnel_embedding'
    ),
    text_search(
      name='title', 
      query=$text_query, 
      mode='vector', 
      text_embedding_ref='title_embedding'
    ),
    text_search(
      name='keyword', 
      query=$text_query, 
      mode='lexical', 
      fuzziness=0
    )
    ORDER BY score(
      expression='0.35 * retrieval.title + 0.35 * retrieval.keyword + 0.2 * retrieval.desc + 0.1 * retrieval.cast'
    )\`,
  parameters: {
    text_query: 'action movies'
  }
}`}
                  </pre>
                </div>
              </DialogContent>
            </Dialog>
          </div>
          <DialogDescription>
            Search for movies using natural language queries. Try searching for genres, actors, or themes.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 w-full min-w-0">
          <Input
            placeholder="Search for movies (eg 'Tina Fey films', 'Japanese horror', 'fantasy')"
            value={searchInput}
            onChange={handleInputChange}
            className="w-full"
          />
          
          {loading && (
            <div className="text-center py-4">
              <div className="text-muted-foreground">Searching...</div>
            </div>
          )}
          
          {!loading && searchInput.trim() && movies.length === 0 && (
            <div className="text-center py-4">
              <div className="text-muted-foreground">No movies found for &quot;{searchInput}&quot;</div>
            </div>
          )}
          
          {!loading && movies.length > 0 && (
            <div className="w-full overflow-hidden min-w-0">
              <div className="mb-12 border-2 border-dashed border-gray-300 rounded-lg p-4 w-full min-w-0">
                <div className="flex items-center justify-between mb-4 min-w-0">
                  <h2 className="text-lg sm:text-2xl font-bold text-primary pl-3 truncate">Search Results for &quot;{searchInput}&quot;</h2>
                </div>
                <div className="relative w-full">
                  <div className="overflow-x-auto pb-4 pl-2 scrollbar-hide w-full">
                    <div className="flex gap-4 w-max min-w-0">
                      {movies.map((movie) => (
                        <div key={movie.id} className="w-40 sm:w-48 flex-shrink-0">
                          <MovieCard movie={movie} />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
