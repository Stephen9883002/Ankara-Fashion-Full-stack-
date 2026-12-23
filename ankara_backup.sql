--
-- PostgreSQL database dump
--

\restrict 0O0B56Nm1p636Pbva36oiPWjdrEPDItfHaithNnHHuJZQZbADiwzZb7SXRhppk0

-- Dumped from database version 18.6
-- Dumped by pg_dump version 18.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

ALTER TABLE IF EXISTS ONLY public.orders DROP CONSTRAINT IF EXISTS orders_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.order_events DROP CONSTRAINT IF EXISTS order_events_order_id_fkey;
ALTER TABLE IF EXISTS ONLY public.order_events DROP CONSTRAINT IF EXISTS order_events_admin_id_fkey;
DROP INDEX IF EXISTS public.orders_payment_reference_key;
DROP INDEX IF EXISTS public.orders_order_number_key;
DROP INDEX IF EXISTS public.order_events_order_id_idx;
ALTER TABLE IF EXISTS ONLY public.users DROP CONSTRAINT IF EXISTS users_pkey;
ALTER TABLE IF EXISTS ONLY public.users DROP CONSTRAINT IF EXISTS users_email_key;
ALTER TABLE IF EXISTS ONLY public.products DROP CONSTRAINT IF EXISTS products_pkey;
ALTER TABLE IF EXISTS ONLY public.orders DROP CONSTRAINT IF EXISTS orders_pkey;
ALTER TABLE IF EXISTS ONLY public.order_events DROP CONSTRAINT IF EXISTS order_events_pkey;
ALTER TABLE IF EXISTS public.users ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.products ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.orders ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.order_events ALTER COLUMN id DROP DEFAULT;
DROP SEQUENCE IF EXISTS public.users_id_seq;
DROP TABLE IF EXISTS public.users;
DROP SEQUENCE IF EXISTS public.products_id_seq;
DROP TABLE IF EXISTS public.products;
DROP SEQUENCE IF EXISTS public.orders_id_seq;
DROP TABLE IF EXISTS public.orders;
DROP SEQUENCE IF EXISTS public.order_events_id_seq;
DROP TABLE IF EXISTS public.order_events;
SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: order_events; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.order_events (
    id integer NOT NULL,
    order_id integer NOT NULL,
    admin_id integer,
    admin_name text,
    action text NOT NULL,
    changes jsonb,
    note text,
    created_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.order_events OWNER TO postgres;

--
-- Name: order_events_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.order_events_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.order_events_id_seq OWNER TO postgres;

--
-- Name: order_events_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.order_events_id_seq OWNED BY public.order_events.id;


--
-- Name: orders; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.orders (
    id integer NOT NULL,
    full_name text NOT NULL,
    email text NOT NULL,
    phone text,
    address text,
    items jsonb NOT NULL,
    total integer NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    payment_reference text,
    status text DEFAULT 'pending'::text,
    user_id integer,
    order_number text NOT NULL
);


ALTER TABLE public.orders OWNER TO postgres;

--
-- Name: orders_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.orders_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.orders_id_seq OWNER TO postgres;

--
-- Name: orders_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.orders_id_seq OWNED BY public.orders.id;


--
-- Name: products; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.products (
    id integer NOT NULL,
    title text NOT NULL,
    price integer NOT NULL,
    image text NOT NULL,
    status_text text NOT NULL,
    status_class text NOT NULL,
    section text NOT NULL,
    category text,
    stock integer DEFAULT 10 NOT NULL,
    CONSTRAINT products_stock_check CHECK ((stock >= 0))
);


ALTER TABLE public.products OWNER TO postgres;

--
-- Name: products_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.products_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.products_id_seq OWNER TO postgres;

--
-- Name: products_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.products_id_seq OWNED BY public.products.id;


--
-- Name: users; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.users (
    id integer NOT NULL,
    full_name text NOT NULL,
    email text NOT NULL,
    password_hash text NOT NULL,
    role text DEFAULT 'customer'::text,
    created_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.users OWNER TO postgres;

--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.users_id_seq OWNER TO postgres;

--
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- Name: order_events id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.order_events ALTER COLUMN id SET DEFAULT nextval('public.order_events_id_seq'::regclass);


--
-- Name: orders id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.orders ALTER COLUMN id SET DEFAULT nextval('public.orders_id_seq'::regclass);


--
-- Name: products id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.products ALTER COLUMN id SET DEFAULT nextval('public.products_id_seq'::regclass);


--
-- Name: users id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- Data for Name: order_events; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.order_events (id, order_id, admin_id, admin_name, action, changes, note, created_at) FROM stdin;
1	62	2	Stephen Geoffrey	status_changed	{"status": {"to": "refunded", "from": "delivered"}}	\N	2026-10-18 12:40:48.000064
2	62	2	Stephen Geoffrey	status_changed	{"status": {"to": "processing", "from": "refunded"}}	\N	2026-10-18 12:40:53.88809
3	62	2	Stephen Geoffrey	status_changed	{"status": {"to": "shipped", "from": "processing"}}	\N	2026-10-18 12:43:07.751544
4	62	2	Stephen Geoffrey	status_changed	{"status": {"to": "delivered", "from": "shipped"}}	\N	2026-10-18 12:43:12.663753
5	55	2	Stephen Geoffrey	details_edited	{"fullName": {"to": "Ann Polycarp voa", "from": "Ann Polycarp"}}	\N	2026-10-18 12:46:50.256091
6	18	2	Stephen Geoffrey	details_edited	{"address": {"to": "Ikoyi lagos Nigeri", "from": "surulere lagos island"}}	customer asks to change delivery address	2026-10-18 20:16:48.652542
7	18	2	Stephen Geoffrey	status_changed	{"status": {"to": "processing", "from": "paid"}}	\N	2026-10-18 20:17:18.883557
8	18	2	Stephen Geoffrey	status_changed	{"status": {"to": "shipped", "from": "processing"}}	\N	2026-10-18 20:17:27.79412
9	18	2	Stephen Geoffrey	status_changed	{"status": {"to": "delivered", "from": "shipped"}}	\N	2026-10-18 20:17:33.176318
10	62	2	Stephen Geoffrey	status_changed	{"status": {"to": "refunded", "from": "delivered"}}	\N	2026-10-19 11:33:00.978879
11	62	2	Stephen Geoffrey	status_changed	{"status": {"to": "processing", "from": "refunded"}}	\N	2026-10-19 11:33:06.428517
12	62	2	Stephen Geoffrey	status_changed	{"status": {"to": "shipped", "from": "processing"}}	\N	2026-10-19 11:33:45.707767
13	59	2	Stephen Geoffrey	status_changed	{"status": {"to": "processing", "from": "paid"}}	\N	2026-10-19 13:13:52.049103
\.


--
-- Data for Name: orders; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.orders (id, full_name, email, phone, address, items, total, created_at, payment_reference, status, user_id, order_number) FROM stdin;
2	stephen	geoffrey@gmail.com	+2347019518494	lagos state nigeria	[{"id": 11, "qty": 1, "image": "./img/pendant 1a.PNG", "price": 65000, "title": "Pendant Set", "section": "newarrivals", "category": null, "statusText": "New", "statusClass": "status available", "numericPrice": 65000}]	65000	2026-10-02 17:00:58.656707	order_1790956768851	paid	\N	ANK-ORDER-261002-4426023717
3	stephen	geoffrey@gmail.com	+2347019518494	lagos state	[{"id": 23, "qty": 1, "image": "./image/bag 1 (3).jpeg", "price": 40000, "title": "The Hobo bag", "section": "category", "category": "hand bag", "statusText": "Available", "statusClass": "available", "numericPrice": 40000}, {"id": 24, "qty": 1, "image": "./image/bag 1 (4).jpeg", "price": 30000, "title": "The Satchel Bag", "section": "category", "category": "hand bag", "statusText": "Available", "statusClass": "available", "numericPrice": 30000}, {"id": 22, "qty": 1, "image": "./image/bag 1 (2).jpeg", "price": 20000, "title": "The Crossbody bag", "section": "category", "category": "hand bag", "statusText": "Out of stock", "statusClass": "sold-out", "numericPrice": 20000}]	90000	2026-10-03 13:01:37.183424	order_1791027727833	paid	\N	ANK-ORDER-261003-3879829496
4	stephen	stephen@gmail.com	+2347019518494	lagos Nigeria	[{"id": 4, "qty": 1, "image": "./img/top1b.PNG", "price": 60000, "title": "Premium Local Tops", "section": "featured", "category": null, "statusText": "Available", "statusClass": "available", "numericPrice": 60000}]	60000	2026-10-03 16:07:01.122431	order_1791039938736	paid	\N	ANK-ORDER-261003-5150204745
5	Simon	simon@gmail.com	+2347019518494	lagos Nigeria	[{"id": 31, "qty": 1, "image": "./image/jewel 1 (3).jpeg", "price": 40000, "title": "Pendant Necklace", "section": "category", "category": "jewelry", "statusText": "Available", "statusClass": "available", "numericPrice": 40000}, {"id": 32, "qty": 1, "image": "./image/jewel 1 (4).jpeg", "price": 25000, "title": "Layered Necklace", "section": "category", "category": "jewelry", "statusText": "Available", "statusClass": "available", "numericPrice": 25000}]	65000	2026-10-03 16:27:25.10848	order_1791041161873	paid	\N	ANK-ORDER-261003-0575765065
6	Simon	simon@gmail.com	+2347019518494	lagos Nigeria	[{"id": 31, "qty": 1, "image": "./image/jewel 1 (3).jpeg", "price": 40000, "title": "Pendant Necklace", "section": "category", "category": "jewelry", "statusText": "Available", "statusClass": "available", "numericPrice": 40000}, {"id": 32, "qty": 1, "image": "./image/jewel 1 (4).jpeg", "price": 25000, "title": "Layered Necklace", "section": "category", "category": "jewelry", "statusText": "Available", "statusClass": "available", "numericPrice": 25000}]	65000	2026-10-03 16:44:24.334876	order_1791042186037	paid	\N	ANK-ORDER-261003-5061172684
7	Stephen Geoofrey	geoffrey@gmail.com	+2347019518494	lagos state Nigeria	[{"id": 11, "qty": 1, "image": "./img/pendant 1a.PNG", "price": 65000, "title": "Pendant Set", "section": "newarrivals", "category": null, "statusText": "New", "statusClass": "status available", "numericPrice": 65000}]	65000	2026-10-03 17:13:02.994624	order_1791043912070	paid	\N	ANK-ORDER-261003-4782042474
8	Chibuike Praise	praise@gmail.com	+235888888	lagos Nigeria	[{"id": 4, "qty": 1, "image": "./img/top1b.PNG", "price": 60000, "title": "Premium Local Tops", "section": "featured", "category": null, "statusText": "Available", "statusClass": "available", "numericPrice": 60000}, {"id": 3, "qty": 1, "image": "./img/necklace 1B.PNG", "price": 50000, "title": "Gold Necklace", "section": "featured", "category": null, "statusText": "out of stock", "statusClass": "sold-out", "numericPrice": 50000}, {"id": 2, "qty": 1, "image": "./img/hand bag 1B.PNG", "price": 28000, "title": "Luxury Hand Bag", "section": "featured", "category": null, "statusText": "Available", "statusClass": "available", "numericPrice": 28000}]	138000	2026-10-03 19:45:08.45719	order_1791053030752	paid	\N	ANK-ORDER-261003-2822236510
9	Chibuike Praise	praise@gmail.com	+235888888	lagos Nigeria	[{"id": 4, "qty": 1, "image": "./img/top1b.PNG", "price": 60000, "title": "Premium Local Tops", "section": "featured", "category": null, "statusText": "Available", "statusClass": "available", "numericPrice": 60000}, {"id": 3, "qty": 1, "image": "./img/necklace 1B.PNG", "price": 50000, "title": "Gold Necklace", "section": "featured", "category": null, "statusText": "out of stock", "statusClass": "sold-out", "numericPrice": 50000}, {"id": 2, "qty": 1, "image": "./img/hand bag 1B.PNG", "price": 28000, "title": "Luxury Hand Bag", "section": "featured", "category": null, "statusText": "Available", "statusClass": "available", "numericPrice": 28000}]	138000	2026-10-03 19:50:41.234777	order_1791053373057	paid	\N	ANK-ORDER-261003-1093700709
10	Pearl Ebuta	ebuta@gmail.com	+234701951849	Ajah lagos Nigeria	[{"id": 4, "qty": 1, "image": "./img/top1b.PNG", "price": 60000, "title": "Premium Local Tops", "section": "featured", "category": null, "statusText": "Available", "statusClass": "available", "numericPrice": 60000}, {"id": 3, "qty": 1, "image": "./img/necklace 1B.PNG", "price": 50000, "title": "Gold Necklace", "section": "featured", "category": null, "statusText": "out of stock", "statusClass": "sold-out", "numericPrice": 50000}, {"id": 1, "qty": 1, "image": "./img/dress 1A.PNG", "price": 35000, "title": "Elegant Dress", "section": "featured", "category": null, "statusText": "Available", "statusClass": "available", "numericPrice": 35000}]	145000	2026-10-03 19:55:31.211545	order_1791053609125	paid	\N	ANK-ORDER-261003-1725686508
21	Guest Guest	guest@gmail.com	+234-5555-555-55	lagos state	[{"id": 9, "qty": 1, "image": "./img/dress 1c.PNG", "price": 45000, "title": "Satin Dress"}, {"id": 10, "qty": 1, "image": "./img/tote 1a.PNG", "price": 50000, "title": "Luxury Tote Bag"}, {"id": 12, "qty": 1, "image": "./image/local 1 (6).jpeg", "price": 50000, "title": "Luxury Native"}]	145000	2026-10-10 16:54:05.444699	ank-c6ccca20e257ecab8686e1c3	paid	2	ANK-ORDER-261010-2931282638
15	Ayomide Annabel	annabel@gmail.com	+2347019518494	lagos state	[{"id": 11, "qty": 1, "image": "./img/pendant 1a.PNG", "price": 65000, "title": "Pendant Set", "section": "newarrivals", "category": null, "statusText": "New", "statusClass": "status available", "numericPrice": 65000}, {"id": 10, "qty": 1, "image": "./img/tote 1a.PNG", "price": 50000, "title": "Luxury Tote Bag", "section": "newarrivals", "category": null, "statusText": "New", "statusClass": "status available", "numericPrice": 50000}]	115000	2026-10-06 14:25:25.993246	order_1791293006849	paid	2	ANK-ORDER-261006-5120630711
12	Micheal ski	ski@gmail.com	+2347019518494	lagos nigeria	[{"id": 6, "qty": 1, "image": "./img/leather bag 1b.PNG", "price": 50000, "title": "Premium Leather", "section": "bestsellers", "category": null, "statusText": "Best Seller", "statusClass": "status available", "numericPrice": 50000}]	50000	2026-10-04 11:53:24.678247	order_1791111134858	paid	\N	ANK-ORDER-261004-7929213709
16	Surprise Stephen	surprise@gmail.com	+2347019518494	lagos state	[{"id": 10, "qty": 1, "image": "./img/tote 1a.PNG", "price": 50000, "title": "Luxury Tote Bag", "section": "newarrivals", "category": null, "statusText": "New", "statusClass": "status available", "numericPrice": 50000}]	50000	2026-10-07 12:22:53.107812	order_1791372081516	paid	2	ANK-ORDER-261007-6368068837
17	stephen Geoffrey	stephen@gmail.com	+23477777777	lagos state	[{"id": 1, "qty": 1, "image": "./img/dress 1A.PNG", "price": 35000, "title": "Elegant Dress", "section": "featured", "category": null, "statusText": "Available", "statusClass": "available", "numericPrice": 35000}, {"id": 2, "qty": 1, "image": "./img/hand bag 1B.PNG", "price": 28000, "title": "Luxury Hand Bag", "section": "featured", "category": null, "statusText": "Available", "statusClass": "available", "numericPrice": 28000}]	63000	2026-10-08 11:14:30.128616	order_1791454333281	paid	2	ANK-ORDER-261008-6577681817
19	Ezi Moses	ezi988@gmail.com	+2347019518494	lagos state	[{"id": 40, "qty": 1, "image": "./image/local 1 (4).jpeg", "price": 55000, "title": "Luxury Native", "section": "category", "category": "natives", "statusText": "Available", "statusClass": "available", "numericPrice": 55000}, {"id": 39, "qty": 1, "image": "./image/local 1 (3).jpeg", "price": 89000, "title": "Modern Native", "section": "category", "category": "natives", "statusText": "Available", "statusClass": "available", "numericPrice": 89000}, {"id": 38, "qty": 1, "image": "./image/local 1 (2).jpeg", "price": 60000, "title": "Festival Look", "section": "category", "category": "natives", "statusText": "Available", "statusClass": "available", "numericPrice": 60000}, {"id": 37, "qty": 1, "image": "./image/local 1 (1).jpeg", "price": 70000, "title": "Native inset", "section": "category", "category": "natives", "statusText": "Available", "statusClass": "available", "numericPrice": 70000}]	274000	2026-10-09 14:40:17.776434	order_1791553138058	paid	5	ANK-ORDER-261009-4737118902
22	Guest Guest	guest@gmail.com	+234-5555-555-55	lagos state	[{"id": 12, "qty": 1, "image": "./image/local 1 (6).jpeg", "price": 50000, "title": "Luxury Native"}]	50000	2026-10-10 16:56:24.055093	ank-80d597e507c5a397abfaf01b	pending	2	ANK-ORDER-261010-8169555249
13	Micheal mike	ski@gmail.com	+2347019518494	lagos nigeria	[{"id": 19, "qty": 1, "image": "./image/Dress 1 (8).jpeg", "price": 85000, "title": "Party Sequin", "section": "category", "category": "dresses", "statusText": "Available", "statusClass": "available", "numericPrice": 85000}]	85000	2026-10-04 13:01:28.767614	order_1791115195025	delivered	\N	ANK-ORDER-261004-5979734335
62	Raynond Mike	mike@gmail.com	+234-44-44-44	lagos state	[{"id": 4, "qty": 1, "image": "./img/top1b.PNG", "price": 60000, "title": "Premium Local Tops"}]	60000	2026-10-17 16:36:22.475412	ank-8190c91f3fbc8675abf1cc3d	shipped	2	ANK-ORDER-261017-0332103836
24	Tamper Test	tamper@example.com	0800	Lagos	[{"id": 1, "qty": 1, "image": "./img/dress 1A.PNG", "price": 35000, "title": "Elegant Dress"}]	35000	2026-10-11 18:57:03.135167	ank-852fa268cecc4d249ee5d1c2	pending	\N	ANK-ORDER-261011-8677961052
35	confirm	confirm@gmail.com	+234	lagos	[{"id": 15, "qty": 1, "image": "./image/Dress 1 (3).jpeg", "price": 70000, "title": "Office Blazer"}]	70000	2026-10-12 13:29:39.322935	ank-dea122150b4ed32d6ca366c8	paid	2	ANK-ORDER-261012-7808454945
60	Jacob Morgan	morgan345@gmail.com	+234 07019518494	hakim dickson close, ajah of Ado road	[{"id": 5, "qty": 1, "image": "./img/dress 1B.PNG", "price": 42000, "title": "Luxury Dress"}, {"id": 6, "qty": 1, "image": "./img/leather bag 1b.PNG", "price": 50000, "title": "Premium Leather"}, {"id": 8, "qty": 1, "image": "./image/local 1 (3).jpeg", "price": 45000, "title": "Premium Native"}, {"id": 9, "qty": 1, "image": "./img/dress 1c.PNG", "price": 45000, "title": "Satin Dress"}, {"id": 1, "qty": 1, "image": "./img/dress 1A.PNG", "price": 35000, "title": "Elegant Dress"}, {"id": 4, "qty": 1, "image": "./img/top1b.PNG", "price": 60000, "title": "Premium Local Tops"}]	277000	2026-10-16 12:03:06.582643	ank-1979e482d2d0b1e7e841bdf2	processing	8	ANK-ORDER-261016-4097812491
61	Stephen Geoffrey	geoffery@gmail.com	+234-555-5555-5555	Ikoyi lagos	[{"id": 5, "qty": 1, "image": "./img/dress 1B.PNG", "price": 42000, "title": "Luxury Dress"}, {"id": 6, "qty": 1, "image": "./img/leather bag 1b.PNG", "price": 50000, "title": "Premium Leather"}, {"id": 8, "qty": 1, "image": "./image/local 1 (3).jpeg", "price": 45000, "title": "Premium Native"}, {"id": 9, "qty": 1, "image": "./img/dress 1c.PNG", "price": 45000, "title": "Satin Dress"}, {"id": 1, "qty": 1, "image": "./img/dress 1A.PNG", "price": 35000, "title": "Elegant Dress"}, {"id": 4, "qty": 1, "image": "./img/top1b.PNG", "price": 60000, "title": "Premium Local Tops"}]	277000	2026-10-16 12:06:32.474363	ank-d031fed8a7532b0231c63452	processing	8	ANK-ORDER-261016-1966949255
23	Stephen Geoffrey	geoffreystephen988@gmail.com	+234 777-777-77	lagos state	[{"id": 13, "qty": 1, "image": "./image/Dress 1 (1).jpeg", "price": 55000, "title": "Ankara Maxi Dress"}, {"id": 15, "qty": 1, "image": "./image/Dress 1 (3).jpeg", "price": 70000, "title": "Office Blazer"}, {"id": 17, "qty": 1, "image": "./image/Dress 1 (5).jpeg", "price": 65000, "title": "The Maxi Dress"}, {"id": 19, "qty": 1, "image": "./image/Dress 1 (8).jpeg", "price": 85000, "title": "Party Sequin"}]	275000	2026-10-10 16:59:57.577416	ank-4d7ec39f6e5d59f253ef9bf3	paid	2	ANK-ORDER-261010-3858423924
25	Stephen	stephen@gmail.com	+234-555-555	lagos state	[{"id": 7, "qty": 1, "image": "./img/necklace 1c.PNG", "price": 65000, "title": "Necklace ste"}]	65000	2026-10-11 19:20:12.535511	ank-00d7336ce8950cb22256113c	paid	\N	ANK-ORDER-261011-2568551312
26	stephen	stephen@gmail.com	+234-555-555	Lagos state	[{"id": 1, "qty": 1, "image": "./img/dress 1A.PNG", "price": 35000, "title": "Elegant Dress"}]	35000	2026-10-11 19:26:08.785989	ank-bded84476b0b90e317b083f1	pending	\N	ANK-ORDER-261011-5149159802
27	Pearl	pearl@gmail.com	+234-555-555-555	lagos state	[{"id": 1, "qty": 1, "image": "./img/dress 1A.PNG", "price": 35000, "title": "Elegant Dress"}]	35000	2026-10-11 19:50:05.991468	ank-6bf6a854439219768d27b53b	paid	\N	ANK-ORDER-261011-3413064568
28	Mike	mike@gmail.com	+234-555-555-555	Abuja fct	[{"id": 40, "qty": 1, "image": "./image/local 1 (4).jpeg", "price": 55000, "title": "Luxury Native"}]	55000	2026-10-12 10:45:47.595479	ank-dcee330a845e0d3ffdfe4589	pending	2	ANK-ORDER-261012-8806154289
29	Mike	mike@gmail.com	+234-555-555-555	Abuja fct	[{"id": 40, "qty": 1, "image": "./image/local 1 (4).jpeg", "price": 55000, "title": "Luxury Native"}]	55000	2026-10-12 10:50:19.988086	ank-25d42519be60183ad6d5aef7	paid	2	ANK-ORDER-261012-0554057699
30	Stephen Geoffrey	stephen@gmail.com	+234-555-555-555	lagos state	[{"id": 1, "qty": 1, "image": "./img/dress 1A.PNG", "price": 35000, "title": "Elegant Dress"}]	35000	2026-10-12 11:08:10.87583	ank-135e287208c0f141a5b3ae72	paid	2	ANK-ORDER-261012-0163887452
31	Test Payment	test@gmail.com	+234-555-555-555	lagos state	[{"id": 25, "qty": 1, "image": "./image/bag 1 (6).jpeg", "price": 50000, "title": "The Hand bag"}]	50000	2026-10-12 11:29:12.21367	ank-8984da899e9251d86f1f9a3f	paid	\N	ANK-ORDER-261012-3836109635
32	Developer React	developer@gmail.com	+234-555-555-555	lagos state	[{"id": 1, "qty": 1, "image": "./img/dress 1A.PNG", "price": 35000, "title": "Elegant Dress"}]	35000	2026-10-12 12:50:56.777542	ank-0d1c65b990c27af761adb5ee	pending	2	ANK-ORDER-261012-5493673068
33	Developer React	developer@gmail.com	+234-555-555-555	lagos state	[{"id": 1, "qty": 1, "image": "./img/dress 1A.PNG", "price": 35000, "title": "Elegant Dress"}]	35000	2026-10-12 12:57:10.482903	ank-6fb21b07fc2606a6e14c06f4	paid	2	ANK-ORDER-261012-3929399077
34	confirm	confirm@gmail.com	+234	lagos	[{"id": 2, "qty": 1, "image": "./img/hand bag 1B.PNG", "price": 28000, "title": "Luxury Hand Bag"}]	28000	2026-10-12 13:21:25.668984	ank-e64a7340da7692a29d890636	paid	2	ANK-ORDER-261012-9434897208
1	stephen Geoffery	geoofrey@gmail.com	+2347019518494	lagos Nigeria	[{"id": 9, "qty": 1, "image": "./img/dress 1c.PNG", "price": 45000, "title": "Satin Dress", "section": "newarrivals", "category": null, "statusText": "New", "statusClass": "status available", "numericPrice": 45000}, {"id": 10, "qty": 1, "image": "./img/tote 1a.PNG", "price": 50000, "title": "Luxury Tote Bag", "section": "newarrivals", "category": null, "statusText": "New", "statusClass": "status available", "numericPrice": 50000}, {"id": 11, "qty": 1, "image": "./img/pendant 1a.PNG", "price": 65000, "title": "Pendant Set", "section": "newarrivals", "category": null, "statusText": "New", "statusClass": "status available", "numericPrice": 65000}, {"id": 12, "qty": 1, "image": "./image/local 1 (6).jpeg", "price": 50000, "title": "Luxury Native", "section": "newarrivals", "category": null, "statusText": "New", "statusClass": "status available", "numericPrice": 50000}]	210000	2026-10-02 11:41:35.842721	\N	pending	\N	ANK-ORDER-261002-0523020945
11	Pearl Ebuta	ebuta@gmail.com	+234701951849	Ajah lagos Nigeria	[{"id": 4, "qty": 2, "image": "./img/top1b.PNG", "price": 60000, "title": "Premium Local Tops", "section": "featured", "category": null, "statusText": "Available", "statusClass": "available", "numericPrice": 60000}, {"id": 3, "qty": 1, "image": "./img/necklace 1B.PNG", "price": 50000, "title": "Gold Necklace", "section": "featured", "category": null, "statusText": "out of stock", "statusClass": "sold-out", "numericPrice": 50000}, {"id": 1, "qty": 1, "image": "./img/dress 1A.PNG", "price": 35000, "title": "Elegant Dress", "section": "featured", "category": null, "statusText": "Available", "statusClass": "available", "numericPrice": 35000}, {"id": 2, "qty": 1, "image": "./img/hand bag 1B.PNG", "price": 28000, "title": "Luxury Hand Bag", "section": "featured", "category": null, "statusText": "Available", "statusClass": "available", "numericPrice": 28000}]	233000	2026-10-04 11:43:57.644908	order_1791110566274	paid	\N	ANK-ORDER-261004-1020667251
14	Ayomide	sammy@gmail.com	+2347019518494	lagos state	[{"id": 8, "qty": 1, "image": "./image/local 1 (3).jpeg", "price": 45000, "title": "Premium Native", "section": "bestsellers", "category": null, "statusText": "Best Seller", "statusClass": "status available", "numericPrice": 45000}, {"id": 7, "qty": 1, "image": "./img/necklace 1c.PNG", "price": 65000, "title": "Necklace ste", "section": "bestsellers", "category": null, "statusText": "Best Seller", "statusClass": "status available", "numericPrice": 65000}, {"id": 6, "qty": 1, "image": "./img/leather bag 1b.PNG", "price": 50000, "title": "Premium Leather", "section": "bestsellers", "category": null, "statusText": "Best Seller", "statusClass": "status available", "numericPrice": 50000}, {"id": 5, "qty": 1, "image": "./img/dress 1B.PNG", "price": 42000, "title": "Luxury Dress", "section": "bestsellers", "category": null, "statusText": "Best Seller", "statusClass": "status available", "numericPrice": 42000}]	202000	2026-10-06 14:21:45.077918	order_1791292834294	paid	\N	ANK-ORDER-261006-5420173883
56	Ann Polycarp	ann@gmail.com	+234-777-777-77	lagos state	[{"id": 4, "qty": 1, "image": "./img/top1b.PNG", "price": 60000, "title": "Premium Local Tops"}]	60000	2026-10-13 13:23:41.822216	ank-7cc9f4c0ec3836a26f6f5359	paid	2	ANK-ORDER-261013-3324817938
57	Geoffrey Stephen	stephengeoffrey94@gmail.com	+234555-555-55	lagos state	[{"id": 5, "qty": 1, "image": "./img/dress 1B.PNG", "price": 42000, "title": "Luxury Dress"}]	42000	2026-10-14 19:10:48.259337	ank-4dfba3decaa932cc26da924a	pending	9	ANK-ORDER-261014-9171887634
58	Kehinde Ayomide	kehinde@gmail.com	+234-444-444-444	Ajah lekki lagso	[{"id": 37, "qty": 1, "image": "./image/local 1 (1).jpeg", "price": 70000, "title": "Native inset"}, {"id": 39, "qty": 1, "image": "./image/local 1 (3).jpeg", "price": 89000, "title": "Modern Native"}, {"id": 40, "qty": 1, "image": "./image/local 1 (4).jpeg", "price": 55000, "title": "Luxury Native"}]	214000	2026-10-16 11:48:37.014602	ank-28b1ee1735d87a9b20211630	pending	8	ANK-ORDER-261016-7926656831
55	Ann Polycarp voa	ann@gmail.com	+234777	lagos	[{"id": 4, "qty": 1, "image": "./img/top1b.PNG", "price": 60000, "title": "Premium Local Tops"}]	60000	2026-10-13 13:21:51.195732	ank-bcd5d769e1e3115d09fbe8fd	pending	2	ANK-ORDER-261013-1207390171
59	Kehinde Ayomide	kehinde@gmail.com	+234-444-444-444	Ajah lekki lagso	[{"id": 37, "qty": 1, "image": "./image/local 1 (1).jpeg", "price": 70000, "title": "Native inset"}, {"id": 39, "qty": 1, "image": "./image/local 1 (3).jpeg", "price": 89000, "title": "Modern Native"}, {"id": 40, "qty": 1, "image": "./image/local 1 (4).jpeg", "price": 55000, "title": "Luxury Native"}]	214000	2026-10-16 11:48:52.176689	ank-51ad50654bea5882dc3bf818	processing	8	ANK-ORDER-261016-3812244675
18	Mike Edinjeji	mike@gmail.com	+2347019518494	Ikoyi lagos Nigeri	[{"id": 9, "qty": 1, "image": "./img/dress 1c.PNG", "price": 45000, "title": "Satin Dress", "section": "newarrivals", "category": null, "statusText": "New", "statusClass": "status available", "numericPrice": 45000}, {"id": 10, "qty": 1, "image": "./img/tote 1a.PNG", "price": 50000, "title": "Luxury Tote Bag", "section": "newarrivals", "category": null, "statusText": "New", "statusClass": "status available", "numericPrice": 50000}, {"id": 12, "qty": 1, "image": "./image/local 1 (6).jpeg", "price": 50000, "title": "Luxury Native", "section": "newarrivals", "category": null, "statusText": "New", "statusClass": "status available", "numericPrice": 50000}, {"id": 11, "qty": 1, "image": "./img/pendant 1a.PNG", "price": 65000, "title": "Pendant Set", "section": "newarrivals", "category": null, "statusText": "New", "statusClass": "status available", "numericPrice": 65000}]	210000	2026-10-08 19:07:19.227977	order_1791482761281	delivered	3	ANK-ORDER-261008-2219513229
63	Chibuike Mike	chibuike22@gmail.com	+234	lagos mainland	[{"id": 1, "qty": 1, "image": "./img/dress 1A.PNG", "price": 35000, "title": "Elegant Dress"}]	35000	2026-10-19 19:41:58.823622	ank-58544a0375ba54f31aae854c	paid	10	ANK-ORDER-261019-5989349820
64	Odogwu Odogwu	mrmony@gmail.com	+234 696966	ikoyi lagos	[{"id": 10, "qty": 3, "image": "./img/tote 1a.PNG", "price": 50000, "title": "Luxury Tote Bag"}, {"id": 11, "qty": 3, "image": "./img/pendant 1a.PNG", "price": 65000, "title": "Pendant Set"}, {"id": 12, "qty": 3, "image": "./image/local 1 (6).jpeg", "price": 50000, "title": "Luxury Native"}, {"id": 9, "qty": 3, "image": "./img/dress 1c.PNG", "price": 45000, "title": "Satin Dress"}]	630000	2026-10-20 15:30:44.974013	ank-46f1be6606deec6904afca53	paid	2	ANK-ORDER-261020-7693582016
\.


--
-- Data for Name: products; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.products (id, title, price, image, status_text, status_class, section, category, stock) FROM stdin;
13	Ankara Maxi Dress	55000	./image/Dress 1 (1).jpeg	Available	available	category	dresses	10
14	Minimal dress	40000	./image/Dress 1 (2).jpeg	Available	available	category	dresses	10
17	The Maxi Dress	65000	./image/Dress 1 (5).jpeg	Available	available	category	dresses	10
18	The   YK2 Dress	50000	./image/Dress 1 (6).jpeg	Available	available	category	dresses	10
19	Party Sequin	85000	./image/Dress 1 (8).jpeg	Available	available	category	dresses	10
21	The Bag / Baguette	30000	./image/bag 1 (1).jpeg	Available	available	category	hand bag	10
23	The Hobo bag	40000	./image/bag 1 (3).jpeg	Available	available	category	hand bag	10
24	The Satchel Bag	30000	./image/bag 1 (4).jpeg	Available	available	category	hand bag	10
26	The cool bag	35000	./image/bag 1 (7).jpeg	Available	available	category	hand bag	10
27	The Better Bag	40000	./image/bag 1 (8).jpeg	Available	available	category	hand bag	10
29	Elegant Necklace	30000	./image/jewel 1 (1).jpeg	Available	available	category	jewelry	10
30	The princess Necklace	50000	./image/jewel 1 (2).jpeg	Available	available	category	jewelry	10
31	Pendant Necklace	40000	./image/jewel 1 (3).jpeg	Available	available	category	jewelry	10
32	Layered Necklace	25000	./image/jewel 1 (4).jpeg	Available	available	category	jewelry	10
33	Standard Necklace	55000	./image/jewel 1 (6).jpeg	Available	available	category	jewelry	10
34	Queen Necklace	60000	./image/jewel 1 (7).jpeg	Available	available	category	jewelry	10
35	Icebox Necklace	50000	./image/jewel 1 (8).jpeg	Available	available	category	jewelry	10
38	Festival Look	60000	./image/local 1 (2).jpeg	Available	available	category	natives	10
41	Vilage Native	30000	./image/local 1 (5).jpeg	Available	available	category	natives	10
42	Best Native	45000	./image/local 1 (6).jpeg	Available	available	category	natives	10
43	cool Native	70000	./image/local 1 (8).jpeg	Available	available	category	natives	10
25	The Hand bag	50000	./image/bag 1 (6).jpeg	Available	available	category	hand bag	9
9	Satin Dress	45000	./img/dress 1c.PNG	New	status available	newarrivals	\N	6
10	Luxury Tote Bag	50000	./img/tote 1a.PNG	New	status available	newarrivals	\N	7
11	Pendant Set	65000	./img/pendant 1a.PNG	New	status available	newarrivals	\N	7
2	Luxury Hand Bag	28000	./img/hand bag 1B.PNG	Available	available	featured	\N	9
15	Office Blazer	70000	./image/Dress 1 (3).jpeg	Available	available	category	dresses	9
12	Luxury Native	50000	./image/local 1 (6).jpeg	New	status available	newarrivals	\N	7
3	Gold Necklace	50000	./img/necklace 1B.PNG	Available	available	featured	\N	0
16	Neck Gown	30000	./image/Dress 1 (4).jpeg	Available	available	category	dresses	0
20	Fly Gown	85000	./image/Dress 1 (9).jpeg	Available	available	category	dresses	0
22	The Crossbody bag	20000	./image/bag 1 (2).jpeg	Available	available	category	hand bag	0
28	The Best Bag	30000	./image/bag 1 (9).jpeg	Available	available	category	hand bag	0
36	Royal Necklace	50000	./image/jewel 1 (9).jpeg	Available	available	category	jewelry	0
44	Best Native	70000	./image/local 1 (9).jpeg	Available	available	category	natives	0
7	Necklace ste	65000	./img/necklace 1c.PNG	Best Seller	status available	bestsellers	\N	9
37	Native inset	70000	./image/local 1 (1).jpeg	Available	available	category	natives	9
39	Modern Native	89000	./image/local 1 (3).jpeg	Available	available	category	natives	9
40	Luxury Native	55000	./image/local 1 (4).jpeg	Available	available	category	natives	8
5	Luxury Dress	42000	./img/dress 1B.PNG	Best Seller	status available	bestsellers	\N	9
6	Premium Leather	50000	./img/leather bag 1b.PNG	Best Seller	status available	bestsellers	\N	9
8	Premium Native	45000	./image/local 1 (3).jpeg	Best Seller	status available	bestsellers	\N	9
4	Premium Local Tops	60000	./img/top1b.PNG	Available	available	featured	\N	7
1	Elegant Dress	35000	./img/dress 1A.PNG	Available	available	featured	\N	7
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.users (id, full_name, email, password_hash, role, created_at) FROM stdin;
1	Test User	test@example.com	$2b$10$4.qcKx/SXPwjNfi7aVj3Ve0X7dHtQvUUDNLAKqqMx9ptycivMy48u	customer	2026-10-04 15:56:51.509133
3	Mike Geoffrey	geoffreystephen989@gmail.com	$2b$10$/RyZuQ5/QkYtho/xwkADduY6EfFiChHC3iLGxp5jdlGAT9n9eio1W	customer	2026-10-06 12:13:21.095815
4	Stephen Geoffrey	geoffreystephen9@gmail.com	$2b$10$W7KjJb/Tyoysku.jjxPqF.tzQJ8EXb4ahC3uo0m5AG.4ICmTimZBS	customer	2026-10-09 14:26:36.187435
5	Ezi Moses	ezi988@gmail.com	$2b$10$FC0T8vupa5cxd8S/ppflNOUHIXMN.euToXK5emK0U0tygEge4sZGO	customer	2026-10-09 14:31:18.770459
6	Stephen Geoffrey	stephen988@gmail.com	$2b$10$SccIljEGKWYQI9a2lIkbfOmrjacmxd6YdnNEZwJIjho7qNyRJO5uq	customer	2026-10-09 18:52:50.436008
7	Mike stephen	geoffrey988@gmail.com	$2b$10$N4hPVjS99maLQH7.f743zOzuKn7tIPFOFJ9UFcPcjgvTzEGzeYYiK	customer	2026-10-10 10:14:37.649229
8	stephen Geoffrey	geoffeystephen988@gmail.com	$2b$10$YU.hUoOhXzE/XypF9NrPdejre7kCi2XwONJZIeD/rEqOnbHxBEVwi	customer	2026-10-12 23:27:29.757199
9	Geoffrey Stephen	stephengeoffrey@gmail.com	$2b$10$KYXlLbrr3Pd4jKOtXva9X.5EaSZTNBSU8LpecqLTw9nO.ar2SrYvK	customer	2026-10-14 19:06:50.490234
2	Stephen Geoffrey	geoffreystephen988@gmail.com	$2b$10$ecCgwf63ljFEAhd2RLYsV.ozQLuQkn8cKLY4HFQr8BB1E1uPpP.2O	admin	2026-10-05 22:04:35.161054
10	Mike Geoffrey	stephengeoffrey94@gmail.com	$2b$10$kQM9gp6LW9CQxjvRYtbPQOEdjEr46Jv.gmcscCwBhRjQHIUMzCgha	admin	2026-10-19 11:55:33.109221
\.


--
-- Name: order_events_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.order_events_id_seq', 13, true);


--
-- Name: orders_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.orders_id_seq', 64, true);


--
-- Name: products_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.products_id_seq', 44, true);


--
-- Name: users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.users_id_seq', 10, true);


--
-- Name: order_events order_events_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.order_events
    ADD CONSTRAINT order_events_pkey PRIMARY KEY (id);


--
-- Name: orders orders_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_pkey PRIMARY KEY (id);


--
-- Name: products products_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_pkey PRIMARY KEY (id);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: order_events_order_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX order_events_order_id_idx ON public.order_events USING btree (order_id);


--
-- Name: orders_order_number_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX orders_order_number_key ON public.orders USING btree (order_number);


--
-- Name: orders_payment_reference_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX orders_payment_reference_key ON public.orders USING btree (payment_reference);


--
-- Name: order_events order_events_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.order_events
    ADD CONSTRAINT order_events_admin_id_fkey FOREIGN KEY (admin_id) REFERENCES public.users(id);


--
-- Name: order_events order_events_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.order_events
    ADD CONSTRAINT order_events_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id);


--
-- Name: orders orders_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- PostgreSQL database dump complete
--

\unrestrict 0O0B56Nm1p636Pbva36oiPWjdrEPDItfHaithNnHHuJZQZbADiwzZb7SXRhppk0

