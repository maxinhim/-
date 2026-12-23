import { supabase } from './supabase.js';

const PAGE = 20;
const POST = '*, author:profiles!posts_author_id_fkey(name), likes(user_id), comments(count), sermon:sermons(preached_on)';

const must = ({ data, error }) => {
  if (error) throw error;
  return data;
};

// 사진 -------------------------------------------------------------------

const URL_TTL = 3600;
const photoUrls = new Map();

async function withPhotos(rows) {
  const now = Date.now();
  const missing = rows
    .map((r) => r.image_path)
    .filter((p) => p && !(photoUrls.get(p)?.until > now));
  if (missing.length) {
    const { data } = await supabase.storage.from('photos').createSignedUrls(missing, URL_TTL);
    data?.forEach((d) => d.signedUrl && photoUrls.set(d.path, { url: d.signedUrl, until: now + (URL_TTL - 600) * 1000 }));
  }
  return rows.map((r) => ({ ...r, image: r.image_path ? photoUrls.get(r.image_path)?.url : null }));
}

// 긴 변 1200px의 JPEG로 줄인다. 위치 정보 같은 메타데이터도 함께 지워진다.
export async function shrink(file) {
  const src = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    const scale = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.82));
    if (!blob) throw new Error('image');
    return blob;
  } finally {
    URL.revokeObjectURL(src);
  }
}

const removePhoto = (path) => path && supabase.storage.from('photos').remove([path]);

// 글 --------------------------------------------------------------------

const shape = (me) => (p) => ({
  ...p,
  mine: p.author_id === me,
  liked: p.likes.some((l) => l.user_id === me),
  likeCount: p.likes.length,
  commentCount: p.comments[0]?.count ?? 0,
});

export async function listPosts({ kind, filter, sermonId }, me, count = PAGE) {
  let q = supabase.from('posts').select(POST).eq('kind', kind);
  if (sermonId) q = q.eq('sermon_id', sermonId);
  if (filter === 'mine') q = q.eq('author_id', me);
  if (filter === 'open') q = q.eq('share_status', 'open');
  const rows = must(await q.order('created_at', { ascending: false }).order('id', { ascending: false }).range(0, count));
  return { posts: (await withPhotos(rows.slice(0, count))).map(shape(me)), more: rows.length > count };
}

export async function getPost(id, me) {
  const row = must(await supabase.from('posts').select(POST).eq('id', id).maybeSingle());
  return row && shape(me)((await withPhotos([row]))[0]);
}

export async function savePost(me, kind, draft, { original, sermonId } = {}) {
  const fields = {
    ref: draft.ref.trim(),
    body: draft.body.trim(),
    items: draft.items.map((x) => x.trim()).filter(Boolean),
    title: draft.title.trim(),
    place: draft.place.trim(),
    is_private: draft.is_private,
    image_path: draft.photo ? `${me}/${crypto.randomUUID()}.jpg` : draft.keepPhoto ? original?.image_path ?? null : null,
  };
  if (draft.photo) {
    must(await supabase.storage.from('photos').upload(fields.image_path, draft.photo, { contentType: 'image/jpeg' }));
  }
  try {
    if (original) must(await supabase.from('posts').update(fields).eq('id', original.id).select('id').single());
    else must(await supabase.from('posts').insert({ kind, sermon_id: sermonId, ...fields }));
  } catch (e) {
    if (draft.photo) await removePhoto(fields.image_path);
    throw e;
  }
  if (original?.image_path && original.image_path !== fields.image_path) await removePhoto(original.image_path);
}

export async function deletePost(post) {
  must(await supabase.from('posts').delete().eq('id', post.id).select('id').single());
  await removePhoto(post.image_path);
}

export const setShareStatus = async (id, share_status) =>
  must(await supabase.from('posts').update({ share_status }).eq('id', id).select('id').single());

export async function setLike(id, me, on) {
  const { error } = on
    ? await supabase.from('likes').insert({ post_id: id })
    : await supabase.from('likes').delete().eq('post_id', id).eq('user_id', me);
  if (error && error.code !== '23505') throw error;
}

// 설교와 주차별 게시판 ------------------------------------------------------

export const listBoards = async () =>
  must(await supabase.from('sermons').select('id, preached_on, title, passage, posts(count)').order('preached_on', { ascending: false }))
    .map((s) => ({ ...s, count: s.posts[0]?.count ?? 0 }));

export const getSermon = async (id) => must(await supabase.from('sermons').select('*').eq('id', id).maybeSingle());

export const latestSermon = async () =>
  must(await supabase.from('sermons').select('*').order('preached_on', { ascending: false }).limit(1).maybeSingle());

export const saveSermon = async (id, fields) => must(await (id
  ? supabase.from('sermons').update(fields).eq('id', id)
  : supabase.from('sermons').insert(fields)).select('id').single());

export const deleteSermon = async (id) => must(await supabase.from('sermons').delete().eq('id', id).select('id').single());

// 댓글 -------------------------------------------------------------------

export const listComments = async (id) =>
  must(await supabase.from('comments').select('*, author:profiles(name)').eq('post_id', id).order('created_at').order('id'));

export const addComment = async (post_id, body) => must(await supabase.from('comments').insert({ post_id, body }));

export const deleteComment = async (id) => must(await supabase.from('comments').delete().eq('id', id));

// 알림 -------------------------------------------------------------------

export const listAlerts = async () =>
  must(await supabase.from('notifications')
    .select('*, actor:profiles!notifications_actor_id_fkey(name), post:posts(kind)')
    .order('created_at', { ascending: false }).limit(50)).filter((a) => a.post);

export async function countUnread() {
  const { count } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('is_read', false);
  return count ?? 0;
}

export const markRead = async () => must(await supabase.from('notifications').update({ is_read: true }).eq('is_read', false));

// 교인 -------------------------------------------------------------------

export const getProfile = async (id) => must(await supabase.from('profiles').select('*').eq('id', id).maybeSingle());

export const rename = async (id, name) => must(await supabase.from('profiles').update({ name }).eq('id', id));

export async function countPending() {
  const { count } = await supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('status', 'pending');
  return count ?? 0;
}

export const listMembers = async () => must(await supabase.from('profiles').select('*').order('created_at', { ascending: false }));

export const setMemberStatus = async (member, new_status) =>
  must(await supabase.rpc('set_member_status', { member, new_status }));

export async function countMine(me) {
  const kinds = ['morning', 'thanks', 'share'];
  const counts = await Promise.all(kinds.map((k) =>
    supabase.from('posts').select('id', { count: 'exact', head: true }).eq('author_id', me).eq('kind', k)));
  return Object.fromEntries(kinds.map((k, i) => [k, counts[i].count ?? 0]));
}
