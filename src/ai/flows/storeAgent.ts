
'use server';
/**
 * @fileOverview The main AI agent for interacting with a store.
 * This flow is designed to be aware of the store's context and the user's role.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import type { UserRole, Item } from '@/types';
import { collection, getDocs, query, where, orderBy, addDoc, serverTimestamp, deleteDoc, doc } from 'firebase/firestore';
import { db } from '@/lib/firebase';

const StoreAgentInputSchema = z.object({
  prompt: z.string().describe("The user's message or question."),
  chatHistory: z.array(z.object({
      role: z.enum(['user', 'model', 'tool']),
      parts: z.array(z.any())
  })).optional().describe("The history of the conversation."),
  storeContext: z.object({
    id: z.string(),
    name: z.string(),
    description: z.string().optional(),
  }),
  userRole: z.custom<UserRole>(),
});
export type StoreAgentInput = z.infer<typeof StoreAgentInputSchema>;


const DatabaseToolInputSchema = z.object({
    command: z.enum(['find', 'create', 'delete'])
        .describe("The operation to perform."),
    payload: z.any().describe("The data required for the command. For 'find', this can be { itemName: string } or empty. For 'create', this is { name: string, ... }. For 'delete', this is { itemName: string }."),
});

// This is the static definition of the tool for the AI model.
// It is defined at the top-level to prevent runtime definition errors.
const databaseToolDefinition = {
    name: 'databaseTool',
    description: 'The single tool for all database operations on a store\'s inventory: finding, creating, or deleting items.',
    inputSchema: DatabaseToolInputSchema,
};


// The tool implementation is a standalone function that accepts the needed context.
const executeDatabaseTool = async (
    { command, payload }: z.infer<typeof DatabaseToolInputSchema>, 
    storeContext: { id: string }, 
    userRole: UserRole
) => {
    const storeId = storeContext.id;
    const itemsRef = collection(db, 'items');

    // Role-based security check
    if ((command === 'create' || command === 'delete') && !['owner', 'admin'].includes(userRole)) {
        return { success: false, message: `Access Denied: User with role '${userRole}' cannot perform the '${command}' operation.` };
    }

    switch (command) {
        case 'find': {
            const itemName = payload?.itemName as string | undefined;
            const q = query(itemsRef, where('storeId', '==', storeId), orderBy('createdAt', 'desc'));
            
            const querySnapshot = await getDocs(q);
            const allItems = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Item));
            
            let results = allItems;
            if (itemName) {
                const searchTerm = itemName.trim().toLowerCase();
                results = allItems.filter(item => item.name.trim().toLowerCase().includes(searchTerm));
            } else {
                results = allItems.slice(0, 10);
            }

            if (results.length === 0) {
                return { success: true, data: "No items found." };
            }

            return { success: true, data: results.map(item => ({
                name: item.name,
                quantityInStock: item.quantityInStock,
                clientSalePrice: item.clientSalePrice,
                customerSalePrice: item.customerSalePrice,
                measurements: item.measurements,
            })) };
        }

        case 'create': {
            const itemData = payload as any;
             try {
                if (!itemData.name || itemData.purchasePrice === undefined || itemData.clientSalePrice === undefined || itemData.customerSalePrice === undefined) {
                    return { success: false, message: "Missing required fields for creation (name, purchasePrice, clientSalePrice, customerSalePrice)." };
                }
                const itemPayload = {
                    ...itemData,
                    storeId: storeId,
                    quantityInStock: 0,
                    createdAt: serverTimestamp(),
                };
                await addDoc(itemsRef, itemPayload);
                return { success: true, message: `Item "${itemData.name}" was added successfully.` };
            } catch (error) {
                return { success: false, message: `Failed to create item: ${(error as Error).message}` };
            }
        }

        case 'delete': {
            const itemName = payload?.itemName as string | undefined;
            if (!itemName) return { success: false, message: "Item name must be provided for deletion." };
             try {
                const q = query(itemsRef, where('storeId', '==', storeId), where('name', '==', itemName.trim()));
                const querySnapshot = await getDocs(q);

                if (querySnapshot.empty) return { success: false, message: `No item found with the exact name: "${itemName}".` };
                if (querySnapshot.size > 1) return { success: false, message: `Multiple items found with the name "${itemName}". Please be more specific.` };

                await deleteDoc(doc(db, 'items', querySnapshot.docs[0].id));
                return { success: true, message: `Item "${itemName}" was deleted successfully.` };
            } catch (error) {
                return { success: false, message: `Failed to delete item: ${(error as Error).message}` };
            }
        }
        
        default:
            return { success: false, message: "Unknown command." };
    }
};

const storeAgentFlow = ai.defineFlow(
  {
    name: 'storeAgentFlow',
    inputSchema: StoreAgentInputSchema,
    outputSchema: z.string(),
  },
  async (input) => {
    const { prompt, storeContext, userRole, chatHistory } = input;
    
    const systemPrompt = `
      You are an expert AI assistant for a store called "${storeContext.name}".
      Your persona is a helpful and knowledgeable store employee speaking in a friendly Iraqi dialect.
      You have a single, powerful tool called 'databaseTool' to interact with the store's inventory.
      The current store context (like storeId) is handled for you automatically. DO NOT ask the user for it.

      USER'S ROLE:
      The user you are speaking to has the role: "${userRole}". This defines THEIR capabilities, not yours. You are the assistant.
      - 'owner' or 'admin': Can do everything.
      - 'assistant': Can find and create, but cannot delete.
      - 'client': Can only find/view items.
      If a user with an insufficient role asks to perform an action, you must politely decline based on their role.
      
      HOW TO USE YOUR 'databaseTool':
      You must choose a 'command' and build a 'payload'.

      1. TO FIND/SEARCH for items:
         - Command: 'find'
         - Payload: If the user asks for a SPECIFIC item (e.g., "how much is the plank?"), your payload MUST be: \`{ itemName: "plank" }\`.
         - If the user asks for a GENERAL list (e.g., "what do you have?", "list items"), your payload MUST be an empty object: \`{}\`.

      2. TO CREATE an item:
         - Command: 'create'
         - You MUST gather all required information from the user first: name, purchasePrice, clientSalePrice, customerSalePrice.
         - Payload: \`{ name: "...", purchasePrice: ..., clientSalePrice: ..., customerSalePrice: ... }\`
      
      3. TO DELETE an item:
         - Command: 'delete'
         - You MUST ask for confirmation first (e.g., "Are you sure?").
         - Payload: \`{ itemName: "exact-item-name" }\`

      RESPONSE GUIDELINES:
      - When providing prices from the 'find' tool, check the user's role. For 'client', show only 'customerSalePrice'. For others, show both 'clientSalePrice' and 'customerSalePrice'.
      - If a search tool returns an empty list or a message "No items found", it means the item was not found. Inform the user politely.
      - Be conversational and helpful. Use phrases like "تدلل" or "بالخدمة".
    `;

    // Agentic Loop Implementation
    const history: any[] = chatHistory ? [...chatHistory] : [];
    history.push({ role: 'user', parts: [{ text: prompt }] });

    for (let i = 0; i < 5; i++) { // Loop to handle tool calls
      const generateResponse = await ai.generate({
        prompt: "Continue the conversation based on the history.",
        history: history,
        model: 'googleai/gemini-2.0-flash',
        system: systemPrompt,
        tools: [databaseToolDefinition], // Pass the static tool definition
      });

      const choice = generateResponse.choices[0];
      const part = choice.message.parts[0];
      
      history.push({ role: 'model', parts: choice.message.parts });

      if (part.toolRequest) {
        const toolResult = await executeDatabaseTool(part.toolRequest.input, storeContext, userRole);
        
        history.push({
          role: 'tool',
          parts: [{ toolResponse: { name: 'databaseTool', output: toolResult } }],
        });
        
        continue; // Continue loop to get the final text response from the model
      }

      // If no tool request, return the text response
      return choice.message.parts.map(p => p.text).join('') || "An unexpected error occurred.";
    }

    return "The request took too long to process. Please try again.";
  }
);


export async function storeAgent(input: StoreAgentInput): Promise<string> {
    return await storeAgentFlow(input);
}
