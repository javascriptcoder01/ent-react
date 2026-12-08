import { fillBody } from "@/utils/whatsapp";

const ICONS = { call: "bx-phone", url: "bx-link-external", quick_reply: "bx-reply" };

export default function WaPreview({ t, vars = [] }) {
    return (
        <div className="rounded-md border border-border bg-[#E5DDD5] p-4">
            {!t ? (
                <p className="py-16 text-center text-sm text-gray-500">Select a template to preview.</p>
            ) : (
                <div className="mx-auto max-w-xs">
                    <div className="rounded-lg rounded-b-none bg-white p-1.5 shadow-sm">
                        {t.type === "media" && (
                            <div className="mb-1.5 flex h-36 items-center justify-center rounded-md bg-gray-700 text-white">
                                <i className="bx bx-play-circle text-4xl" />
                            </div>
                        )}
                        <p className="whitespace-pre-line px-1.5 text-[13px] leading-snug text-[#111b21]">{fillBody(t.body, vars)}</p>
                        {t.footer && <p className="px-1.5 pt-1 text-[11px] text-gray-500">{t.footer}</p>}
                        <p className="px-1.5 pt-1 text-right text-[11px] text-gray-500">10:30 AM</p>
                    </div>
                    {(t.buttons ?? []).map((b, i) => (
                        <div key={`${b.text}-${i}`} className="flex items-center justify-center gap-1.5 border-t border-gray-200 bg-white py-2 text-[13px] font-medium text-[#027eb5] last:rounded-b-lg">
                            <i className={`bx ${ICONS[b.kind] ?? "bx-link"}`} /> {b.text}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}