import Link from "next/link";

export default function DashboardButton(){
    return(
        <>
            <Link className="hover:cursor-pointer hover:underline" href={"/dashboard"}>Dashboard</Link>
        </>
    )
}