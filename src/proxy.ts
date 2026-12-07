
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { signOut } from "./lib/auth/client";

export async function proxy(request: NextRequest) {
    let supabaseResponse = NextResponse.next({
        request,
    });

    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        {
            cookies: {
                getAll() {
                    return request.cookies.getAll();
                },
                setAll(cookiesToSet, headers) {
                    cookiesToSet.forEach(({ name, value }) => {
                        request.cookies.set(name, value);
                    });

                    supabaseResponse = NextResponse.next({
                        request,
                    });

                    cookiesToSet.forEach(({ name, value, options }) => {
                        supabaseResponse.cookies.set(
                            name,
                            value,
                            options
                        );
                    });

                    Object.entries(headers).forEach(([key, value]) => {
                        supabaseResponse.headers.set(key, value);
                    });
                },
            },
        }
    );

    // Verify user against Supabase Auth server
    const {
        data: { user },
        error,
    } = await supabase.auth.getUser();

    const isAuthenticated = !error && !!user;

    const isAuthPage =
        request.nextUrl.pathname.startsWith("/auth/");

    // User does not exist or session is invalid
    if (!isAuthenticated) {
        // Clear local authentication session
        await signOut()

        // Redirect protected pages to login
        if (!isAuthPage) {
            const response = NextResponse.redirect(
                new URL("/auth/login", request.url)
            );

            // Preserve Supabase cookie deletions
            supabaseResponse.cookies.getAll().forEach((cookie) => {
                response.cookies.set(cookie);
            });

            return response;
        }

        return supabaseResponse;
    }

    // Authenticated users should not access auth pages
    if (isAuthenticated && isAuthPage) {
        return NextResponse.redirect(
            new URL("/", request.url)
        );
    }

    return supabaseResponse;
}

export const config = {
    matcher: [
        "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
    ],
};
