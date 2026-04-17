/**
 * Re-export swarm types from the shared trading-types module.
 * Kept for backward compatibility — all consumers can continue importing from here.
 */
export type {
  AgentStatus,
  SignalDirection,
  SignalStatus,
  VoteType,
  AgentInfo,
  SwarmStatus,
  TradingSignal,
  ConsensusVote,
  PortfolioSnapshot,
  Position,
  PerformanceData,
} from "@/lib/trading-types";
