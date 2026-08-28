// Shared DTO types used by the API and the client.

export type NoteType = "money" | "checklist" | "text";
export type Operation = "+" | "-";

export interface HistoryEntryDTO {
  id: string;
  operation: Operation;
  amountMinor: number;
  changedAt: string;
}

export interface TransactionDTO {
  id: string;
  operation: Operation;
  amountMinor: number;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  history: HistoryEntryDTO[];
}

export interface RowDTO {
  id: string;
  title: string;
  checked: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  transactions: TransactionDTO[];
}

export interface NoteDTO {
  id: string;
  title: string;
  type: NoteType;
  textBody: string;
  currency: string;
  color: string;
  pinned: boolean;
  archived: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  rows: RowDTO[];
}

export type SortMode = "updated" | "created" | "alpha";
