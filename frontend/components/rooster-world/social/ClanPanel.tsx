"use client";

import { useState, useEffect } from "react";
import {
  createClan,
  joinClan,
  leaveClan,
  promoteMember,
  kickMember,
  searchClans,
  getMyClan,
  type Clan,
} from "@/lib/rooster-world/clan";

interface ClanPanelProps {
  u2coinBalance: number;
  onClose: () => void;
}

type ClanTab = "my_clan" | "search" | "create";

const CREATE_COST = 1000;

export function ClanPanel({ u2coinBalance, onClose }: ClanPanelProps) {
  const [tab, setTab] = useState<ClanTab>("search");
  const [myClan, setMyClan] = useState<Clan | null>(getMyClan());
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Clan[]>([]);
  const [loading, setLoading] = useState(false);

  // Create clan form
  const [clanName, setClanName] = useState("");
  const [clanTag, setClanTag] = useState("");
  const [clanMotto, setClanMotto] = useState("");

  // Initial search
  useEffect(() => {
    searchClans("").then(setSearchResults);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (myClan) setTab("my_clan");
  }, [myClan]);

  async function handleSearch() {
    setLoading(true);
    const results = await searchClans(searchQuery);
    setSearchResults(results);
    setLoading(false);
  }

  async function handleCreate() {
    if (!clanName.trim() || !clanTag.trim()) return;
    if (u2coinBalance < CREATE_COST) return;
    setLoading(true);
    const clan = await createClan(clanName, clanTag, clanMotto);
    setMyClan(clan);
    setLoading(false);
    setTab("my_clan");
  }

  async function handleJoin(clanId: string) {
    setLoading(true);
    const success = await joinClan(clanId);
    if (success) setMyClan(getMyClan());
    setLoading(false);
  }

  async function handleLeave() {
    setLoading(true);
    await leaveClan();
    setMyClan(null);
    setLoading(false);
    setTab("search");
  }

  async function handlePromote(memberId: string) {
    await promoteMember(memberId);
    setMyClan(getMyClan());
  }

  async function handleKick(memberId: string) {
    await kickMember(memberId);
    setMyClan(getMyClan());
  }

  const isLeader = myClan?.leaderId === "player";
  const isOfficer = myClan?.members.find((m) => m.id === "player")?.rank === "officer";

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="relative w-full max-w-lg mx-4 rounded-2xl border border-white/10 bg-slate-950/95 backdrop-blur-md overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h2 className="text-lg font-bold text-white">Clans</h2>
          <button onClick={onClose} className="rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-400 hover:bg-white/10">
            ESC
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-white/10">
          {(["my_clan", "search", "create"] as ClanTab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 px-3 py-2 text-xs font-medium capitalize transition-colors
                ${tab === t ? "text-[#00f0ff] border-b-2 border-[#00f0ff] bg-white/[0.03]" : "text-slate-500 hover:text-slate-300"}`}
            >
              {t === "my_clan" ? "My Clan" : t === "search" ? "Search" : "Create"}
            </button>
          ))}
        </div>

        <div className="p-6 max-h-[60vh] overflow-y-auto">
          {/* MY CLAN TAB */}
          {tab === "my_clan" && (
            <>
              {!myClan ? (
                <div className="text-center py-8">
                  <div className="text-3xl mb-2">🛡️</div>
                  <p className="text-slate-400 text-sm">You don&apos;t have a clan yet</p>
                  <p className="text-xs text-slate-600 mt-1">Search for a clan or create your own</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Clan info */}
                  <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center justify-center h-10 w-10 rounded-lg bg-[#00f0ff]/10 text-[#00f0ff] font-bold text-sm">
                        [{myClan.tag}]
                      </div>
                      <div>
                        <div className="text-sm font-bold text-white">{myClan.name}</div>
                        <div className="text-[10px] text-slate-500 italic">&quot;{myClan.motto}&quot;</div>
                      </div>
                      <div className="ml-auto text-right">
                        <div className="text-xs text-[#00f0ff]">Lv.{myClan.level}</div>
                        <div className="text-[10px] text-slate-500">{myClan.wins}W / {myClan.losses}L</div>
                      </div>
                    </div>
                    {/* XP bar */}
                    <div className="mt-3">
                      <div className="flex justify-between text-[9px] text-slate-500 mb-1">
                        <span>Clan XP</span>
                        <span>{myClan.xp} / {myClan.xpToNextLevel}</span>
                      </div>
                      <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#00f0ff] to-[#0080ff]"
                          style={{ width: `${(myClan.xp / myClan.xpToNextLevel) * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Members */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] text-slate-500">
                        MEMBERS ({myClan.members.length}/{myClan.maxMembers})
                      </span>
                    </div>
                    <div className="space-y-1">
                      {myClan.members.map((member) => (
                        <div
                          key={member.id}
                          className="flex items-center gap-3 rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2"
                        >
                          <div className={`h-2 w-2 rounded-full ${member.isOnline ? "bg-emerald-400" : "bg-slate-600"}`} />
                          <div className="flex-1">
                            <div className="text-xs text-white">
                              {member.name}
                              <span className={`ml-1 text-[9px] ${
                                member.rank === "leader" ? "text-amber-400" : member.rank === "officer" ? "text-[#00f0ff]" : "text-slate-500"
                              }`}>
                                [{member.rank}]
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-500">Lv.{member.level} • ELO {member.arenaElo}</div>
                          </div>
                          {/* Actions */}
                          {(isLeader || isOfficer) && member.id !== "player" && member.rank !== "leader" && (
                            <div className="flex gap-1">
                              {isLeader && member.rank === "member" && (
                                <button
                                  onClick={() => handlePromote(member.id)}
                                  className="rounded px-2 py-0.5 text-[9px] text-[#00f0ff] border border-[#00f0ff]/20 hover:bg-[#00f0ff]/10"
                                >
                                  Promote
                                </button>
                              )}
                              {isLeader && (
                                <button
                                  onClick={() => handleKick(member.id)}
                                  className="rounded px-2 py-0.5 text-[9px] text-rose-400 border border-rose-400/20 hover:bg-rose-400/10"
                                >
                                  Kick
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Leave button */}
                  <button
                    onClick={handleLeave}
                    className="w-full rounded-lg border border-rose-500/20 bg-rose-500/10 py-2 text-xs text-rose-400 hover:bg-rose-500/20"
                  >
                    Leave Clan
                  </button>
                </div>
              )}
            </>
          )}

          {/* SEARCH TAB */}
          {tab === "search" && (
            <div className="space-y-4">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                  placeholder="Search by name or tag..."
                  className="flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none"
                />
                <button
                  onClick={handleSearch}
                  disabled={loading}
                  className="rounded-lg bg-[#00f0ff]/20 px-4 py-2 text-xs text-[#00f0ff] hover:bg-[#00f0ff]/30"
                >
                  Search
                </button>
              </div>

              <div className="space-y-2">
                {searchResults.map((clan) => (
                  <div
                    key={clan.id}
                    className="rounded-xl border border-white/10 bg-white/[0.02] p-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex items-center justify-center h-8 w-8 rounded-lg bg-white/5 text-xs font-bold text-slate-300">
                        [{clan.tag}]
                      </div>
                      <div className="flex-1">
                        <div className="text-xs font-medium text-white">{clan.name}</div>
                        <div className="text-[10px] text-slate-500">
                          Lv.{clan.level} • {clan.members.length}/{clan.maxMembers} members • {clan.wins}W/{clan.losses}L
                        </div>
                      </div>
                      {!myClan && (
                        <button
                          onClick={() => handleJoin(clan.id)}
                          disabled={loading}
                          className="rounded-lg bg-[#00f0ff]/20 px-3 py-1 text-[10px] text-[#00f0ff] hover:bg-[#00f0ff]/30"
                        >
                          Apply
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {searchResults.length === 0 && (
                  <p className="text-center text-xs text-slate-600 py-4">No clans found</p>
                )}
              </div>
            </div>
          )}

          {/* CREATE TAB */}
          {tab === "create" && (
            <div className="space-y-4">
              {myClan ? (
                <div className="text-center py-8">
                  <p className="text-slate-400 text-sm">You&apos;re already in a clan</p>
                  <p className="text-xs text-slate-600">Leave your current clan first</p>
                </div>
              ) : (
                <>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-1">CLAN NAME</label>
                    <input
                      type="text"
                      value={clanName}
                      onChange={(e) => setClanName(e.target.value.slice(0, 24))}
                      placeholder="Enter clan name..."
                      className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-1">TAG (2-4 characters)</label>
                    <input
                      type="text"
                      value={clanTag}
                      onChange={(e) => setClanTag(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4))}
                      placeholder="PHNX"
                      className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-1">MOTTO</label>
                    <textarea
                      value={clanMotto}
                      onChange={(e) => setClanMotto(e.target.value.slice(0, 100))}
                      placeholder="Your clan's battle cry..."
                      rows={2}
                      className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none resize-none"
                    />
                  </div>
                  <button
                    onClick={handleCreate}
                    disabled={loading || !clanName.trim() || clanTag.length < 2 || u2coinBalance < CREATE_COST}
                    className="w-full rounded-xl bg-gradient-to-r from-[#00f0ff] to-[#0080ff] py-2.5 text-sm font-medium text-white
                      disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    Create Clan ({CREATE_COST} u2coin)
                  </button>
                  {u2coinBalance < CREATE_COST && (
                    <p className="text-center text-[10px] text-rose-400">
                      Not enough u2coin ({u2coinBalance}/{CREATE_COST})
                    </p>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
