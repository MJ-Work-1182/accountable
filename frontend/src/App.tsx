import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, useRouteError } from "react-router";
import { RouterProvider } from "react-router/dom";
import { PageNotFound } from "./components/NotFound";
import { Page, Shell } from "./components/Shell";
import { ApiError, ConnectionLost } from "./lib/api";
import { ContactPage } from "./pages/ContactPage";
import { ContactsPage } from "./pages/ContactsPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DealPage } from "./pages/DealPage";
import { DealsPage } from "./pages/DealsPage";
import { OrganizationPage } from "./pages/OrganizationPage";
import { OrganizationsPage } from "./pages/OrganizationsPage";
import { PipelinePage } from "./pages/PipelinePage";

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // The backend is on this computer, so losing the internet mustn't pause anything (C2).
        // A backend that really can't be reached shows the banner instead (N5).
        networkMode: "always",
        // Refetch when the window is used again. Don't keep retrying answers that won't change.
        refetchOnWindowFocus: true,
        retry: (failures, error) => !(error instanceof ApiError) && !(error instanceof ConnectionLost) && failures < 1,
      },
      mutations: { networkMode: "always" },
    },
  });
}

const queryClient = makeQueryClient();

function RouteError() {
  const error = useRouteError();
  return (
    <Page>
      <p role="alert">Something went wrong on this screen. Refresh the page to try again.</p>
      <pre className="visually-hidden">{error instanceof Error ? error.message : String(error)}</pre>
    </Page>
  );
}

const router = createBrowserRouter([
  {
    path: "/",
    element: <Shell />,
    errorElement: <RouteError />,
    children: [
      {
        errorElement: <RouteError />,
        children: [
          { index: true, element: <DashboardPage /> },
          { path: "pipeline", element: <PipelinePage /> },
          { path: "deals", element: <DealsPage /> },
          { path: "deals/:id", element: <DealPage /> },
          { path: "contacts", element: <ContactsPage /> },
          { path: "contacts/:id", element: <ContactPage /> },
          { path: "organizations", element: <OrganizationsPage /> },
          { path: "organizations/:id", element: <OrganizationPage /> },
          {
            path: "*",
            element: (
              <Page>
                <PageNotFound />
              </Page>
            ),
          },
        ],
      },
    ],
  },
]);

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
