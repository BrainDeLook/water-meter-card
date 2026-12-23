# Water Meter Card

A Home Assistant dashboard card for cumulative water meters. Readings appear on a mechanical dial and in large text below it. Choose hot or cold water for each meter and group meters by room. The card has no external dependencies.

![Water Meter Card with bathroom and shower groups](docs/preview.png)

## Install

[![Open in Home Assistant](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=BrainDeLook&repository=water-meter-card&category=plugin)

Open the repository using the button above, or add `https://github.com/BrainDeLook/water-meter-card` as a custom repository in HACS or Marketplace with the **Dashboard** category. Download the card and reload Home Assistant.

In a dashboard, add **Счётчики воды** (Water Meter Card). The visual editor is in Russian. For each meter, pick a sensor, enter a label and optionally set a room (**Комната**). Select cold or hot water under **Тип воды**. For a whole-home dashboard, add all meters to one card. For a dedicated room view, add a separate card containing that room’s sensors.

### YAML example

```yaml
type: custom:water-meter-card
title: Water meters
meters:
  - entity: sensor.bathroom_cold_water_total
    name: Cold water meter
    room: Bathroom
    kind: cold
    serial: 05-520564-MA
  - entity: sensor.bathroom_hot_water_total
    name: Hot water meter
    room: Bathroom
    kind: hot
```

Replace the example entities with your cumulative volume sensors. The card reads the sensor’s unit automatically. Set `unit: L` or `unit: m3` if needed. Five black digits show whole cubic metres and three red digits show litres. Set `serial` (for example `05-520564-MA`) to print the meter’s serial number on the dial face, as on the physical meter; it is repeated in the text under the reading. `serial` is optional.

## Установка и настройка

Откройте репозиторий в Home Assistant кнопкой выше или добавьте его вручную через меню пользовательских репозиториев HACS или Marketplace, категория **Панель управления**. Скачайте карточку и обновите страницу.

На панели добавьте **Счётчики воды**. Для каждого счётчика выберите сенсор, подпись, комнату и тип воды. Необязательное поле **Серийный номер** печатает номер на циферблате, как на самом счётчике, и дублирует его в подписи под показанием. Одинаковые названия комнат объединяют счётчики в одну группу. Для отдельного экрана комнаты добавьте туда экземпляр карточки с нужными сенсорами.

Для быстрого доступа с iPhone создайте панель «Вода», откройте её в Safari под своей учётной записью Home Assistant и добавьте страницу на экран «Домой».

## License

MIT
