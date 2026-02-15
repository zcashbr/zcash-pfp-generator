import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Loader2, Download, Users } from "lucide-react";

export default function Gallery() {
  const [offset, setOffset] = useState(0);
  const limit = 50;

  const stableInput = useMemo(() => ({ limit, offset }), [limit, offset]);

  const galleryQuery = trpc.avatar.gallery.useQuery(stableInput, {
    refetchOnWindowFocus: false,
  });

  const avatars = galleryQuery.data?.avatars ?? [];
  const total = galleryQuery.data?.total ?? 0;
  const hasMore = galleryQuery.data?.hasMore ?? false;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-black italic">
            <span className="text-yellow-400">Community</span> Ledger
          </h2>
          <p className="text-gray-500 text-sm mt-1 flex items-center gap-2">
            <Users className="w-4 h-4" />
            {total} IDENTITIES MINTED
          </p>
        </div>
      </div>

      {galleryQuery.isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-yellow-400" />
          <span className="ml-3 text-gray-500">Loading community ledger...</span>
        </div>
      ) : avatars.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-gray-600 text-lg">No identities minted yet.</p>
          <p className="text-gray-700 text-sm mt-2">
            Go to Generator to create the first one.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {avatars.map((avatar) => (
              <div
                key={avatar.id}
                className="group rounded-xl overflow-hidden bg-[#111] border border-gray-800 hover:border-yellow-400/50 transition-all hover:shadow-lg hover:shadow-yellow-400/10"
              >
                <div className="relative">
                  <img
                    src={avatar.imageUrl}
                    alt={avatar.username || "avatar"}
                    className="w-full aspect-square object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-center pb-3">
                    <a
                      href={avatar.imageUrl}
                      download={`zcash-pfp-${avatar.username || "avatar"}.png`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-yellow-400 text-black px-3 py-1 rounded-md text-xs font-bold flex items-center gap-1"
                    >
                      <Download className="w-3 h-3" />
                      Download
                    </a>
                  </div>
                </div>
                <div className="p-2.5">
                  <div className="text-center text-xs text-yellow-400 font-bold font-mono">
                    {`> ${avatar.username || "anon"}`}
                  </div>
                  <div className="text-center text-[10px] text-gray-600 mt-0.5 uppercase">
                    {avatar.style} / {avatar.logo}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {(hasMore || offset > 0) && (
            <div className="flex items-center justify-center gap-4 mt-8">
              <button
                onClick={() => setOffset(Math.max(0, offset - limit))}
                disabled={offset === 0}
                className="px-4 py-2 rounded-lg text-sm font-bold border border-gray-700 text-gray-400 hover:border-yellow-400 hover:text-yellow-400 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
              >
                Previous
              </button>
              <span className="text-gray-500 text-xs">
                {offset + 1}-{Math.min(offset + limit, total)} of {total}
              </span>
              <button
                onClick={() => setOffset(offset + limit)}
                disabled={!hasMore}
                className="px-4 py-2 rounded-lg text-sm font-bold border border-gray-700 text-gray-400 hover:border-yellow-400 hover:text-yellow-400 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
