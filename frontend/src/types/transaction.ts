export interface Category {
  id: string;
  name: string;
  color_code: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  amount: number;
  category: string;
  date: string; // YYYY-MM-DD
  notes?: string;
  source_image_url?: string;
  ocr_confidence_score?: number;
  created_at: string;
}

export interface TransactionPayload {
  amount: number;
  category: string;
  date: string;
  notes?: string;
  source_image_url?: string;
  ocr_confidence_score?: number;
}
