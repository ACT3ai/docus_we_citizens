# videos/

The MP4s in this directory are git-ignored. Each one is added and pinned on the
IPFS node on Bryan's Mac and embedded in the site by CID, through the public
gateways listed in ~/BGit/CLAUDE.md ("IPFS Gateways for Video Embeds").

To restore a file on another machine: `ipfs get -o videos/<file> <CID>`
To re-announce one that no gateway can find: `ipfs pin ls <CID>` then `ipfs routing provide <CID>`

| File | CID | Source | Embedded on |
|---|---|---|---|
| we_the_citizens_conferences.mp4 | bafybeidu3c7xuo5rtonut4eckqepu27ddxqwgyyjybwqi7els2bkhhtple | ~/_Mirror/video_creation/WeTheCitizens/compressed.mp4 (2026-10-12, 6:36, H.264 + AAC, 137 MB) | site/docs/conferences/overview.mdx; site/docs/r/yearly_conference/overview.mdx; site/docs/videos/overview.mdx; site/docs/videos/political_conferences.mdx |
| project_constitu_we_citizens.mp4 | bafybeidlt6kkhep5gczx3xj7bvqutxw7kwplgvipkxmph6gvsoifqxj63q | Project Constitution interview, YouTube IVXsC8Ucy9M (2026-10-21, 1:21:31, H.264 1080p + AAC, 503 MB) | site/docs/videos/overview.mdx; site/docs/videos/welcome_interview.mdx |
| influencers.mp4 | bafybeidwoz6scuj77mxejhphjfme26pcbiuqad6lkwewpdgomwzq2hirba | YouTube ttBCSYTKtLg (2026-11-05, 57:38), re-encoded 2026-11-10 to H.264 1080p yuv420p + AAC, 338 MB. Replaced influencers_replacing_reporters.mp4 (same content and duration, 816 MB, CID bafybeicygwqw7mxhfxpv5sycnxemelmwnyrho6ixzwfrb2jmnvfn7nhr5i), which was unpinned and deleted 2026-11-10 | site/docs/videos/overview.mdx; site/docs/videos/influencers_replacing_reporters.mdx |

Embed the CIDv1 (bafy...) form, as charlie-kirk does. It is the same content and the same pin as the
CIDv0 (Qm...) form (`ipfs cid base32 <Qm>` converts), but on 2026-10-17 ipfs.filebase.io had cached a
504 for the Qm address while serving the bafy address in full. After embedding a new CID, warm it by
fetching the whole file once through every gateway, so a viewer who seeks mid-video does not hit a cold block.

Every video also has its own page under site/docs/videos/ (https://wethecitizens.io/videos/overview/). When you add a
video here, add its page there and a row to the table on site/docs/videos/overview.mdx.
