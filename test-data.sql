--
-- PostgreSQL database dump
--

\restrict PMExe7ihftiCOYkYsXX5nNsMSbhVR6BmCMlz2ryt6BhNnVkrKZloQUSvRgcItxb

-- Dumped from database version 16.16
-- Dumped by pg_dump version 16.16

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Data for Name: comentarios; Type: TABLE DATA; Schema: public; Owner: postgres
--

SET SESSION AUTHORIZATION DEFAULT;

ALTER TABLE public.comentarios DISABLE TRIGGER ALL;



ALTER TABLE public.comentarios ENABLE TRIGGER ALL;

--
-- Data for Name: pedidos; Type: TABLE DATA; Schema: public; Owner: postgres
--

ALTER TABLE public.pedidos DISABLE TRIGGER ALL;



ALTER TABLE public.pedidos ENABLE TRIGGER ALL;

--
-- Data for Name: productos; Type: TABLE DATA; Schema: public; Owner: postgres
--

ALTER TABLE public.productos DISABLE TRIGGER ALL;

INSERT INTO public.productos VALUES (1, 'Espresso Pocillo Brasil', 'espresso', 'Brasil', 'Pocillo', 18, 2500.00, 140.00, '18 g de caf├® Brasil. Acidez baja, cuerpo denso, notas de avellana.', true);
INSERT INTO public.productos VALUES (2, 'Espresso Mediano Brasil', 'espresso', 'Brasil', 'Mediano', 27, 2500.00, 140.00, '27 g de caf├® Brasil. Acidez baja, cuerpo denso, notas de avellana.', true);
INSERT INTO public.productos VALUES (3, 'Espresso Taza grande Brasil', 'espresso', 'Brasil', 'Taza grande', 36, 2500.00, 140.00, '36 g de caf├® Brasil. Acidez baja, cuerpo denso, notas de avellana.', true);
INSERT INTO public.productos VALUES (4, 'Espresso Pocillo Colombia', 'espresso', 'Colombia', 'Pocillo', 18, 2500.00, 180.00, '18 g de caf├® Colombia. Acidez media, cuerpo equilibrado, notas c├¡tricas y florales.', true);
INSERT INTO public.productos VALUES (5, 'Espresso Mediano Colombia', 'espresso', 'Colombia', 'Mediano', 27, 2500.00, 180.00, '27 g de caf├® Colombia. Acidez media, cuerpo equilibrado, notas c├¡tricas y florales.', true);
INSERT INTO public.productos VALUES (6, 'Espresso Taza grande Colombia', 'espresso', 'Colombia', 'Taza grande', 36, 2500.00, 180.00, '36 g de caf├® Colombia. Acidez media, cuerpo equilibrado, notas c├¡tricas y florales.', true);
INSERT INTO public.productos VALUES (7, 'Espresso Pocillo Etiop├¡a', 'espresso', 'Etiop├¡a', 'Pocillo', 18, 2500.00, 240.00, '18 g de caf├® Etiop├¡a. Acidez muy viva, cuerpo ligero, notas frutales.', true);
INSERT INTO public.productos VALUES (8, 'Espresso Mediano Etiop├¡a', 'espresso', 'Etiop├¡a', 'Mediano', 27, 2500.00, 240.00, '27 g de caf├® Etiop├¡a. Acidez muy viva, cuerpo ligero, notas frutales.', true);
INSERT INTO public.productos VALUES (9, 'Espresso Taza grande Etiop├¡a', 'espresso', 'Etiop├¡a', 'Taza grande', 36, 2500.00, 240.00, '36 g de caf├® Etiop├¡a. Acidez muy viva, cuerpo ligero, notas frutales.', true);
INSERT INTO public.productos VALUES (10, 'Filtrado Pocillo Brasil', 'filtrado', 'Brasil', 'Pocillo', 6, 3200.00, 140.00, '6 g de caf├® Brasil. Acidez baja, cuerpo denso, notas de avellana.', true);
INSERT INTO public.productos VALUES (11, 'Filtrado Mediano Brasil', 'filtrado', 'Brasil', 'Mediano', 15, 3200.00, 140.00, '15 g de caf├® Brasil. Acidez baja, cuerpo denso, notas de avellana.', true);
INSERT INTO public.productos VALUES (12, 'Filtrado Taza grande Brasil', 'filtrado', 'Brasil', 'Taza grande', 25, 3200.00, 140.00, '25 g de caf├® Brasil. Acidez baja, cuerpo denso, notas de avellana.', true);
INSERT INTO public.productos VALUES (13, 'Filtrado Pocillo Colombia', 'filtrado', 'Colombia', 'Pocillo', 6, 3200.00, 180.00, '6 g de caf├® Colombia. Acidez media, cuerpo equilibrado, notas c├¡tricas y florales.', true);
INSERT INTO public.productos VALUES (14, 'Filtrado Mediano Colombia', 'filtrado', 'Colombia', 'Mediano', 15, 3200.00, 180.00, '15 g de caf├® Colombia. Acidez media, cuerpo equilibrado, notas c├¡tricas y florales.', true);
INSERT INTO public.productos VALUES (15, 'Filtrado Taza grande Colombia', 'filtrado', 'Colombia', 'Taza grande', 25, 3200.00, 180.00, '25 g de caf├® Colombia. Acidez media, cuerpo equilibrado, notas c├¡tricas y florales.', true);
INSERT INTO public.productos VALUES (16, 'Filtrado Pocillo Etiop├¡a', 'filtrado', 'Etiop├¡a', 'Pocillo', 6, 3200.00, 240.00, '6 g de caf├® Etiop├¡a. Acidez muy viva, cuerpo ligero, notas frutales.', true);
INSERT INTO public.productos VALUES (17, 'Filtrado Mediano Etiop├¡a', 'filtrado', 'Etiop├¡a', 'Mediano', 15, 3200.00, 240.00, '15 g de caf├® Etiop├¡a. Acidez muy viva, cuerpo ligero, notas frutales.', true);
INSERT INTO public.productos VALUES (18, 'Filtrado Taza grande Etiop├¡a', 'filtrado', 'Etiop├¡a', 'Taza grande', 25, 3200.00, 240.00, '25 g de caf├® Etiop├¡a. Acidez muy viva, cuerpo ligero, notas frutales.', true);
INSERT INTO public.productos VALUES (19, 'Muffin de chocolate', 'pasteleria', NULL, NULL, NULL, 2500.00, 0.00, 'Muffin reci├®n horneado con chips de chocolate.', true);
INSERT INTO public.productos VALUES (20, 'Porci├│n de torta selva negra', 'pasteleria', NULL, NULL, NULL, 4200.00, 0.00, 'Porci├│n de torta selva negra con crema y cereza.', true);


ALTER TABLE public.productos ENABLE TRIGGER ALL;

--
-- Data for Name: pedido_items; Type: TABLE DATA; Schema: public; Owner: postgres
--

ALTER TABLE public.pedido_items DISABLE TRIGGER ALL;



ALTER TABLE public.pedido_items ENABLE TRIGGER ALL;

--
-- Data for Name: usuarios; Type: TABLE DATA; Schema: public; Owner: postgres
--

ALTER TABLE public.usuarios DISABLE TRIGGER ALL;

INSERT INTO public.usuarios VALUES (1, 'admin', '$2a$12$hO8WdMc99HZyzoBtVSPNQuHoT8bDvrXrgf2NFcMfP6nI1yeDEuhQq', 'admin', 'Administraci├│n', '2026-12-18 03:13:03.177871+00');
INSERT INTO public.usuarios VALUES (2, 'valentina', '$2a$12$YMS3bNhrcIemdpA9qiZVDOTEjAg6NOby.bdL6eqbB/4/9NM.sEXSm', 'admin', 'Valentina', '2026-12-18 03:13:03.434833+00');
INSERT INTO public.usuarios VALUES (3, 'barista', '$2a$12$USJS2tnfnVzslaWrXK6O4OEV8M7ymwTd.1ozjYzfQQsAtuQ6J7362', 'barista', 'Barista', '2026-12-18 03:13:03.688699+00');
INSERT INTO public.usuarios VALUES (4, 'mozo', '$2a$12$zRvJAloyNd5v3Wf255TEc.yW7vGzQLFZDTo4t0YFvGdn40YSZD6X6', 'mozo', 'Mozo de sala', '2026-12-18 03:13:03.941694+00');
INSERT INTO public.usuarios VALUES (5, 'cliente', '$2a$12$nYA9.40Pi50RP7UpcHbxAOly68P7m.2lfwJhLnDg8CU.0/qA14Jfi', 'cliente', 'Cliente', '2026-12-18 03:13:04.192877+00');


ALTER TABLE public.usuarios ENABLE TRIGGER ALL;

--
-- Name: comentarios_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.comentarios_id_seq', 1, false);


--
-- Name: pedido_items_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.pedido_items_id_seq', 1, false);


--
-- Name: pedidos_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.pedidos_id_seq', 1, false);


--
-- Name: productos_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.productos_id_seq', 40, true);


--
-- Name: usuarios_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.usuarios_id_seq', 10, true);


--
-- PostgreSQL database dump complete
--

\unrestrict PMExe7ihftiCOYkYsXX5nNsMSbhVR6BmCMlz2ryt6BhNnVkrKZloQUSvRgcItxb

