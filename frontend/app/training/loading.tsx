import { CardListSkeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return <CardListSkeleton count={4} columns={2} label="Loading Training Ground..." />;
}
