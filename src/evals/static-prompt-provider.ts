import type { ApiProvider, ProviderResponse } from "promptfoo";

export default class StaticPromptProvider implements ApiProvider {
  id(): string {
    return "polyglot-eval:static-candidate";
  }

  async callApi(prompt: string): Promise<ProviderResponse> {
    return { output: prompt };
  }
}
