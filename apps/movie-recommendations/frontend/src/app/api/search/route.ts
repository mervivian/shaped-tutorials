import { SHAPED_API_ENDPOINTS } from "@/constants/shaped";
import { NextResponse } from "next/server";
import { getInteractionsFromServerCookie } from "@/lib/interactions";

const token = process.env.SHAPED_API_KEY ?? "";

export async function POST(req: Request) { 
    try {
        const payload = await req.json();
        
        // Get interactions from cookies
        const cookieHeader = req.headers.get('cookie') || '';
        const interactions = getInteractionsFromServerCookie(cookieHeader);
        
        console.log("/api/search called", {
            payload,
            interactionsCount: interactions.length,
        });

        // search by text query
        
        const res = await fetch(SHAPED_API_ENDPOINTS.QUERY_V2, {
            method: 'POST',
            headers: {
                "Content-Type": "application/json",
                "x-api-key": token,
            },
            body: JSON.stringify({
                query: `SELECT * FROM text_search(name='desc',query=$text_query, mode='vector', text_embedding_ref='description_content_embedding'),
                            text_search(name='cast', query=$text_query, mode='vector', text_embedding_ref='personnel_embedding'),
                            text_search(name='title', query=$text_query, mode='vector', text_embedding_ref='title_embedding'),
                            text_search(name='keyword', query=$text_query, mode='lexical', fuzziness=0)
                        ORDER BY score(expression='0.35 * retrieval.title + 0.35 * retrieval.keyword + 0.2 * retrieval.desc + 0.1 * retrieval.cast')`, 
                parameters: {
                    text_query: payload?.text_query ?? ''
                }
            }
        )
        })
        const data = await res.json()
        return NextResponse.json({ ok: true, data }, { status: 202 });
    } catch (error) {
        console.error('Error in rank API:', error);
        return NextResponse.json(
            { ok: false, error: 'Internal server error' }, 
            { status: 500 }
        );
    }
}