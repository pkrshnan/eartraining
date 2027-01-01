export interface Attempt {
  id: string;
  item: string;
  session: number;
  at: string;
  right: boolean;
  seconds: number | null;
}
