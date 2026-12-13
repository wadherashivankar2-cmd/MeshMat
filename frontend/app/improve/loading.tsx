import { CardListSkeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return <CardListSkeleton count={3} columns={1} label="Loading Improve..." />;
}
