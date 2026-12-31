"use client";

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@repo/design-system/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@repo/design-system/components/ui/card";
import { TriangleAlert } from "lucide-react";

import { DeleteAccountButton } from "./delete-account-button";
import { DeleteWorkspaceButton } from "./delete-workspace-button";

export function SettingsAccountActions() {
  return (
    <Card className="border-destructive/30">
      <CardHeader className="border-b border-border pb-6">
        <CardTitle className="text-destructive">Danger zone</CardTitle>
        <CardDescription>
          Destructive actions for this workspace and your account.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6 pt-6">
        <Alert variant="destructive">
          <TriangleAlert aria-hidden />
          <AlertTitle>Irreversible</AlertTitle>
          <AlertDescription>
            Deleting your account permanently removes all your workspaces and
            boards.
          </AlertDescription>
        </Alert>

        <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-4">
          <div>
            <h3 className="font-medium text-foreground text-sm">
              Delete this workspace
            </h3>
            <p className="mt-1 text-muted-foreground text-xs">
              Workspace deletion is currently unavailable.
            </p>
          </div>
          <DeleteWorkspaceButton />
        </div>

        <div className="space-y-3 rounded-lg border border-destructive/25 bg-destructive/5 p-4">
          <div>
            <h3 className="font-medium text-foreground text-sm">
              Delete your account
            </h3>
            <p className="mt-1 text-muted-foreground text-xs">
              You will be signed out on all devices.
            </p>
          </div>
          <DeleteAccountButton />
        </div>
      </CardContent>
    </Card>
  );
}
