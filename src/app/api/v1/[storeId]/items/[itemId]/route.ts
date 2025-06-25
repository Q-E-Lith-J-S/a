
import { NextResponse, type NextRequest } from 'next/server';
import { doc, getDoc, updateDoc, deleteDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { withApiKeyAuth } from '@/lib/api-auth';
import type { Item, ItemPatchData } from '@/types';

// Helper to check if item belongs to the store
async function getItem(storeId: string, itemId: string): Promise<Item | null> {
    const itemRef = doc(db, 'items', itemId);
    const itemSnap = await getDoc(itemRef);

    if (!itemSnap.exists() || itemSnap.data().storeId !== storeId) {
        return null;
    }
    return { id: itemSnap.id, ...itemSnap.data() } as Item;
}

// GET /api/v1/[storeId]/items/[itemId] - Get a single item
export const GET = withApiKeyAuth(async (req, context) => {
    const { storeId, itemId } = context.params;
    try {
        const item = await getItem(storeId, itemId as string);
        if (!item) {
            return NextResponse.json({ error: 'Not Found: Item not found or does not belong to this store.' }, { status: 404 });
        }
        return NextResponse.json(item);
    } catch (error) {
        console.error(`API GET Item ${itemId} Error:`, error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
});

// PUT /api/v1/[storeId]/items/[itemId] - Update an item
export const PUT = withApiKeyAuth(async (req, context) => {
    const { storeId, itemId } = context.params;
    try {
        const itemRef = doc(db, 'items', itemId as string);
        const itemSnap = await getDoc(itemRef);

        if (!itemSnap.exists() || itemSnap.data().storeId !== storeId) {
            return NextResponse.json({ error: 'Not Found: Item not found or does not belong to this store.' }, { status: 404 });
        }

        const body = await req.json() as Partial<ItemPatchData>;
        if (Object.keys(body).length === 0) {
            return NextResponse.json({ error: 'Bad Request: No update data provided.' }, { status: 400 });
        }
        
        await updateDoc(itemRef, body);

        const updatedItem = await getItem(storeId, itemId as string);
        return NextResponse.json(updatedItem);

    } catch (error: any) {
        console.error(`API PUT Item ${itemId} Error:`, error);
        if (error.name === 'SyntaxError') {
             return NextResponse.json({ error: 'Bad Request: Invalid JSON body.' }, { status: 400 });
        }
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
});


// DELETE /api/v1/[storeId]/items/[itemId] - Delete an item
export const DELETE = withApiKeyAuth(async (req, context) => {
    const { storeId, itemId } = context.params;
    try {
        const itemRef = doc(db, 'items', itemId as string);
        const itemSnap = await getDoc(itemRef);

        if (!itemSnap.exists() || itemSnap.data().storeId !== storeId) {
            return NextResponse.json({ error: 'Not Found: Item not found or does not belong to this store.' }, { status: 404 });
        }
        
        // Note: This basic delete does not check if the item is in any orders.
        // A more robust implementation might prevent deletion if the item is referenced elsewhere.
        await deleteDoc(itemRef);
        
        return new NextResponse(null, { status: 204 }); // No Content

    } catch (error) {
        console.error(`API DELETE Item ${itemId} Error:`, error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
});
