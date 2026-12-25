export type Transaction = {
  id: string;
  customer: string;
  email: string;
  product: string;
  sku: string;
  orderNumber: string;
  total: number;
  status: string;
  payment: string;
  method: string;
  date: string;
  category: string;
  uploader: string;
  quantity: number | null;
};
