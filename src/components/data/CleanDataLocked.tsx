import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

/** Guests and the sample dataset: the controls are shown but cannot be used, and no cleaning request is sent. */
export function CleanDataLocked({ guest }: { guest: boolean }) {
  return (
    <div className="space-y-3">
      <p id="clean-data-locked" className="text-sm text-muted-foreground">
        {guest ? (
          <>Guests can explore the sample dataset.{" "}
            <Link to="/sign-up" className="font-medium text-teal hover:underline">Create a free account</Link> to upload, clean and enrich your own data.</>
        ) : "The sample dataset can't be changed. Upload your own file to clean it."}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button disabled aria-describedby="clean-data-locked" className="bg-teal text-white hover:bg-teal/90">Preview changes</Button>
        <Button disabled aria-describedby="clean-data-locked" variant="outline">Reset</Button>
      </div>
    </div>
  );
}
