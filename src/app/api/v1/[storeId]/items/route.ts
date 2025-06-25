
import { NextResponse, type NextRequest } from 'next/server';
import { collection, addDoc, getDocs, query, orderBy, where, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { withApiKeyAuth } from '@/lib/api-auth';
import type { Item, ItemFormData } from '@/types';

// GET /api/v1/[storeId]/items - List all items for a store
export const GET = withApiKeyAuth(async (req, context) => {
    const { storeId } = context.params;
    
    try {
        const itemsRef = collection(db, 'items');
        const q = query(itemsRef, where('storeId', '==', storeId), orderBy('createdAt', 'desc'));
        const querySnapshot = await getDocs(q);
        
        const items = querySnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));
        
        return NextResponse.json(items);
    } catch (error) {
        console.error('API GET Items Error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
});

// POST /api/v1/[storeId]/items - Create a new item for a store
export const POST = withApiKeyAuth(async (req, context) => {
    const { storeId } = context.params;
    
    try {
        const body = await req.json() as Partial<ItemFormData>;

        const { name, purchasePrice, clientSalePrice, customerSalePrice } = body;
        if (!name || purchasePrice === undefined || clientSalePrice === undefined || customerSalePrice === undefined) {
            return NextResponse.json({ error: 'Bad Request: Missing required fields (name, purchasePrice, clientSalePrice, customerSalePrice).' }, { status: 400 });
        }

        const itemPayload = {
            ...body,
            storeId: storeId,
            quantityInStock: body.quantityInStock || 0, // Default to 0 if not provided
            createdAt: serverTimestamp(),
        };

        const docRef = await addDoc(collection(db, 'items'), itemPayload);

        return NextResponse.json({ id: docRef.id, ...itemPayload }, { status: 201 });
    } catch (error: any) {
        console.error('API POST Item Error:', error);
        if (error.name === 'SyntaxError') {
             return NextResponse.json({ error: 'Bad Request: Invalid JSON body.' }, { status: 400 });
        }
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
});
