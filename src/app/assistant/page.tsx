import { ChatWorkspace } from "@/components/chat/chat-workspace";
import { WorkspaceOnboarding } from "@/components/onboarding/workspace-onboarding";

export default function AssistantPage() {
  return <WorkspaceOnboarding><ChatWorkspace /></WorkspaceOnboarding>;
}
