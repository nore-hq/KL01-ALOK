'use server';

import { getDb } from '@/db';
import { partners } from '@/db/schema';
import { revalidatePath } from 'next/cache';
import { getAuthSession, isPartnerSession } from '@/utils/auth';
import { eq } from 'drizzle-orm';

export async function getPartners() {
    const session = await getAuthSession();
    if (!session || isPartnerSession(session)) {
        throw new Error('Unauthorized: Admin access required');
    }
    const db = getDb();
    const allPartners = await db
        .select({
            id: partners.id,
            name: partners.name,
            username: partners.username,
            createdAt: partners.createdAt,
        })
        .from(partners)
        .all();
    return allPartners;
}

export async function getPartnerById(id: string) {
    const session = await getAuthSession();
    if (!session || isPartnerSession(session)) {
        throw new Error('Unauthorized: Admin access required');
    }
    const db = getDb();
    const rows = await db
        .select({
            id: partners.id,
            name: partners.name,
            username: partners.username,
            createdAt: partners.createdAt,
        })
        .from(partners)
        .where(eq(partners.id, id))
        .limit(1);
    return rows[0] || null;
}

export async function createPartner(formData: FormData) {
    const session = await getAuthSession();
    if (!session || isPartnerSession(session)) {
        throw new Error('Unauthorized: Admin access required');
    }

    const name = formData.get('name') as string;
    const username = formData.get('username') as string;
    const password = formData.get('password') as string;

    if (!name || !username || !password) {
        throw new Error('All fields are required');
    }

    const db = getDb();
    
    const { hash } = await import('bcrypt-ts');
    const passwordHash = await hash(password, 10);

    const newPartner = {
        id: crypto.randomUUID(),
        name,
        username: username.trim().toLowerCase(),
        passwordHash,
        createdAt: new Date().toISOString()
    };

    await db.insert(partners).values(newPartner).run();
    revalidatePath('/partners');
}

export async function updatePartner(formData: FormData) {
    const session = await getAuthSession();
    if (!session || isPartnerSession(session)) {
        throw new Error('Unauthorized: Admin access required');
    }

    const id = formData.get('id') as string;
    const name = formData.get('name') as string;
    const username = formData.get('username') as string;
    const password = formData.get('password') as string;

    if (!id || !name || !username) {
        throw new Error('ID, Name, and Username are required');
    }

    const db = getDb();
    
    const updateData: any = { name, username: username.trim().toLowerCase() };
    
    if (password) {
        const { hash } = await import('bcrypt-ts');
        updateData.passwordHash = await hash(password, 10);
    }

    await db.update(partners).set(updateData).where(eq(partners.id, id)).run();
    revalidatePath('/partners');
    revalidatePath(`/partners/${id}`);
}
