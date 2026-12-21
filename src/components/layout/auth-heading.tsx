import Image from "next/image";
import Link from "next/link";
import appIcon from "../../../public/web-app-manifest-512x512.png";

/** The app's icon and name above the sign-in forms, linking to the landing page. */
export function AuthHeading() {
  return (
    <div className="space-y-2">
      <h1 className="text-4xl font-bold tracking-tight">
        <Link
          href="/"
          className="inline-flex flex-col items-center rounded-md outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {/* The icon file has black padding, so it needs little space around it. */}
          <Image src={appIcon} alt="" width={104} height={104} priority className="-mt-3" />
          GainChain
        </Link>
      </h1>
      <p className="text-muted-foreground text-sm">Train. Earn. Evolve.</p>
    </div>
  );
}
