# KOKOMI Job Capture extension

This unpacked Chrome extension captures only the LinkedIn job details visible in the current tab, after you click **Send job to KOKOMI**. It never reads credentials or cookies. The extension sends the visible job title, company, URL, and description to an already-open KOKOMI Assistant tab; you still review the composer and click Send before KOKOMI analyzes the posting.

## Install locally

1. Open `chrome://extensions` and enable **Developer mode**.
2. Choose **Load unpacked** and select this `extension` folder.
3. Sign in to KOKOMI and open `/assistant` in another tab.
4. Open a LinkedIn job page where you can view the full description and click **Send job to KOKOMI**.
5. Review the captured job in the KOKOMI composer and send it.

The manifest currently allows `localhost:3000` and `kokomi-tan.vercel.app`. Add the production host to the manifest and reload the extension if you deploy KOKOMI on another domain. LinkedIn may change its page markup, so extraction selectors can need updates.
