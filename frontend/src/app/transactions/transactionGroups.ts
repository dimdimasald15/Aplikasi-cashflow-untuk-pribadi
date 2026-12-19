import { extractBackendReceiptPath } from "@/lib/receipt";
import type { Transaction } from "@/types/transaction";

export interface TransactionGroup {
  key: string;
  receiptPath: string | null;
  transactions: [Transaction, ...Transaction[]];
}

export function groupTransactions(transactions: Transaction[]): TransactionGroup[] {
  const groups = new Map<string, TransactionGroup>();
  for (const transaction of transactions) {
    const receiptPath = extractBackendReceiptPath(transaction.source_image_url);
    const key = receiptPath ?? `transaction:${transaction.id}`;
    const group = groups.get(key);

    if (group) {
      group.transactions.push(transaction);
    } else {
      groups.set(key, { key, receiptPath, transactions: [transaction] });
    }
  }
  return [...groups.values()];
}

export function receiptTransactionIds(groups: TransactionGroup[]): string[] {
  return groups.flatMap((group) => group.receiptPath ? [group.transactions[0].id] : []);
}
