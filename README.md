# Greedy RAG Agent

An AI-powered skydiving assistant designed to help website visitors explore information, get answers to their questions, and make informed decisions through a custom conversational experience.

Rather than integrating a conventional chatbot, this project features a custom-built skydiving-inspired chat widget with animations designed to complement the website's identity.

**Live Demo:** https://greedy-rag-agent.vercel.app

**GitHub Repository:** https://github.com/prajwal896/greedy-rag-agent

---

## 1. Project Overview

Greedy RAG Agent is a Retrieval-Augmented Generation (RAG) based conversational assistant built for a skydiving website.

The primary objective was to create an assistant that could answer visitor queries using the website's knowledge base instead of relying entirely on an AI model's general knowledge.

The project combines:
- Retrieval-Augmented Generation (RAG)
- Gemini Embeddings for semantic representation
- Qdrant as the vector database
- Gemini Flash for response generation
- A custom-built animated chat interface

The focus was not just on building an AI chatbot, but also on creating an experience that feels like a natural extension of the website.

## 2. Chat SDK Selection & Custom Widget

### Why a custom chat widget?

The assignment preferred an open-source chat SDK. However, I decided to build a custom chat widget instead.

The reason was primarily design and user experience.

Most websites use conventional chat interfaces that look almost identical. Since this project revolves around skydiving, I wanted the assistant itself to reflect the website's theme.

I developed a custom skydiving-inspired chat widget featuring:
- Custom skydiver-inspired animations.
- A distinctive interaction experience.
- Visual elements consistent with the website's identity.
- A conversational interface designed specifically for this project.

The intention was to avoid introducing a generic third-party interface that would feel disconnected from the website.

**Trade-off:** Building a custom widget provided greater control over the appearance and interactions, but required additional development effort compared to integrating an existing open-source SDK.

## 3. Technical Architecture

The project follows a Retrieval-Augmented Generation architecture.

### How it works

The knowledge retrieval and response-generation pipeline works as follows:

1. **Knowledge Base:** Relevant website information and reference content are collected.
2. **Chunking:** The knowledge base is divided into smaller, manageable text chunks to improve retrieval.
3. **Embedding Generation:** Gemini Embeddings converts the text chunks into vector representations.
4. **Vector Storage:** These embeddings and their associated content are stored in Qdrant.
5. **User Query:** A visitor submits a question through the custom chat widget.
6. **Semantic Retrieval:** The user's query is converted into an embedding and used to retrieve relevant information from Qdrant.
7. **Response Generation:** Retrieved context is passed to Gemini Flash, which generates a response grounded in the available information.
8. **Response Delivery:** The generated answer is displayed through the custom chat interface.

### Architecture Diagram

```text
             USER
               |
               v
      Custom Chat Widget
               |
               v
         User Query
               |
               v
       Gemini Embeddings
               |
               v
            Qdrant
       Vector Retrieval
               |
               v
       Relevant Context
               |
               v
         Gemini Flash
        Response Generation
               |
               v
       Grounded Response
               |
               v
        Custom Chat UI
```

### Knowledge Ingestion Pipeline

```text
Website Knowledge Base
          |
          v
       Chunking
          |
          v
   Gemini Embeddings
          |
          v
     Vector Storage
          |
          v
        Qdrant
```

### Grounding Rules

The assistant is intended to prioritize information retrieved from the project's knowledge base.

The grounding approach follows these principles:

- Retrieved knowledge should be the primary source for answering project-specific questions.
- Responses should remain relevant to the visitor's actual question.
- The assistant should avoid inventing prices, policies, availability, or other business-specific information.
- If sufficient information is unavailable in the retrieved context, the assistant should acknowledge the limitation rather than confidently fabricate an answer.

## 4. Technology Stack

| Technology | Purpose |
|---|---|
| JavaScript | Application development |
| Node.js | Backend runtime |
| Express.js | Backend server and API |
| HTML, CSS, JavaScript | Frontend interface |
| Gemini Embeddings | Text and query embeddings |
| Qdrant | Vector database |
| Gemini Flash | AI response generation |
| Git & GitHub | Version control |

## 5. Design Decisions

### A. Website UI Improvements

Before developing the assistant, I reviewed the original website and identified several visual issues that could negatively affect the visitor experience.

Rather than simply reproducing the existing layout, I created a redesigned static website.

Some of the improvements included:

**1. Image Presentation**

Certain horizontally rectangular sections contained images that appeared noticeably blurry because of how the images were presented.

I adjusted the layout to provide better visual proportions and a more balanced presentation.

**2. The "Ready to Jump on Your Own" Section**

This section contained considerable unused vertical space, making the overall layout feel incomplete.

I redesigned the section to use the available space more effectively.

**3. Minimalism Without Emptiness**

My design philosophy was to distinguish between minimalism and simply removing content.

A minimal website should feel clean and intentional, not incomplete.

I aimed to maintain sufficient visual content and spacing so that visitors could naturally navigate toward the information they need without unnecessary clutter.

### B. Choosing Qdrant Over a General-Purpose Database

For vector storage and semantic retrieval, I chose Qdrant.

While databases such as MongoDB Atlas also support vector search, Qdrant is specifically designed around vector search and similarity retrieval.

The decision was based on:

- A dedicated vector database architecture.
- Semantic similarity search capabilities.
- Efficient storage and retrieval of embeddings.
- A technology stack specifically suited to the RAG retrieval pipeline.

The choice was driven by the requirements of this project rather than an assumption that other databases cannot perform vector searches.

### C. Custom Chat Experience

I deliberately avoided a conventional chatbot interface.

The custom animated skydiving widget was designed to make the assistant feel like part of the website rather than an external tool embedded into it.

## 6. Project Setup

### Prerequisites

- Node.js and npm
- A Google Gemini API key
- A Qdrant instance (local or cloud)
- Git

### Environment Variables

Create a `.env` file in the project root.

```env
PORT=3000
GEMINI_API_KEY=your_gemini_api_key
QDRANT_URL=your_qdrant_url
QDRANT_API_KEY=your_qdrant_api_key
```

Replace the placeholder values with your actual credentials.

Never commit your `.env` file or expose API keys publicly.

### Installation

Clone the repository:

```bash
git clone https://github.com/prajwal896/greedy-rag-agent.git

cd greedy-rag-agent
```

Install dependencies:

```bash
npm install
```

### Knowledge Base Ingestion

Run the ingestion script to process the knowledge base, generate embeddings, and store the resulting vectors in Qdrant.

```bash
npm run ingest
```

### Run the Application

```bash
npm start
```

For development:

```bash
npm run dev
```

### Deployment

The application is deployed on Vercel as a serverless function (`api/index.js` + `vercel.json`), and the same code runs on any Node.js-compatible hosting platform.

Deployment requires:
- Configuring the environment variables.
- Connecting to a hosted Qdrant instance.
- Providing the Gemini API credentials.
- Running the knowledge ingestion process.
- Starting the Express server (or deploying the serverless entry on Vercel).

**Deployment URL:** https://greedy-rag-agent.vercel.app

## 7. Known Limitations & Scope Decisions

The current implementation focuses on building a functional RAG-based conversational assistant rather than recreating the entire website's functionality inside a chat interface.

Some assignment requirements were approached differently based on the intended purpose of the project.

| Assignment Requirement | Implementation |
|---|---|
| RAG-based AI assistant | Implemented |
| Gemini Embeddings | Implemented |
| Qdrant vector database | Implemented |
| Gemini Flash response generation | Implemented |
| Custom animated chat interface | Implemented |
| Next.js | Not implemented; current build uses Express with a static frontend |
| Package cards inside chat | Not implemented |
| Booking card with date picker | Not implemented |

### Why Package and Booking Cards Were Not Prioritized

The website already provides its own interface for presenting information and handling visitor interactions.

I felt that duplicating the booking experience inside a conversational interface would not necessarily improve the user experience.

A chatbot is particularly useful for answering questions, retrieving information, and helping visitors understand available services. However, booking involves more structured interactions, where a dedicated website interface can provide a clearer experience.

Rather than forcing every website feature into the chatbot, I chose to keep the assistant focused on its primary purpose: knowledge retrieval and conversational assistance.

### Future Scope: Voice-Based Booking Assistant

One potential direction for extending this project would be integrating a voice-based AI agent.

Unlike a conventional text chatbot, a voice agent could provide a more natural conversational booking experience by guiding visitors through the process, collecting relevant details, and interacting with the website's booking system.

This could potentially make booking more intuitive while keeping the existing website booking interface available.

These are intentional scope decisions and potential future improvements, not features claimed to be implemented in the current version.

### Limitations

- The frontend currently uses a static website rather than Next.js.
- Interactive package cards are not yet integrated into the conversation.
- The booking flow, including a date-picker component, is not implemented.
- The current implementation may not cover every possible visitor query if the required information is absent from the knowledge base.

These are acknowledged gaps in the current version rather than features being presented as completed.

## 8. Future Improvements

Potential improvements include:

- Migrating the frontend to Next.js.
- Adding interactive skydiving package cards directly inside chat responses.
- Implementing a booking card with a date picker.
- Improving knowledge-base coverage and retrieval quality.
- Adding more structured responses for package and booking-related queries.
- Improving the overall conversational experience.

## 9. Development Philosophy

The central idea behind this project was to build an AI assistant that complements a website rather than attempting to replace every existing website interaction.

I focused on three principles:

1. **Purpose-driven functionality:** The assistant should excel at retrieving knowledge and answering visitor questions instead of unnecessarily duplicating existing website features.
2. **Contextual user experience:** The interface should reflect the identity of the website. This led to the development of a custom animated skydiving chat widget.
3. **Practical technical decisions:** Technologies and architectural choices should serve the actual requirements of the application.

I believe good product development is not just about implementing every possible feature. It is also about understanding which features genuinely improve the user experience and which are better handled elsewhere.

## 10. AI Usage

Built with Claude Code (agent code) and Muse (research, knowledge base, deploy, testing). Full honest log, prompts and planning note: [`ai-log/ai-log.md`](ai-log/ai-log.md).

---

**Built as part of an AI-powered website assistant project.**
