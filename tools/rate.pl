# How good was each player? Adds a grade ("r", 0 Free agent to 5 Legendary) and the reason ("w") to tools/raw/players.json.
# Run after trivia.pl. Built only from Wikipedia's career tables and honours: no ratings from any video game or data company.
#
# 1. Every league season, anywhere, gets a level: how strong the team was, how much they played, goals for their position,
#    and honours won that season.
# 2. Peak is the average of the best three seasons. Staying near the top for years adds more.
# 3. Senior caps, weighted by country, and individual honours lift players whose teams were not as good as they were.
use strict; use warnings; use utf8; use lib 'tools'; use Wiki; use JSON::PP; use Unicode::Normalize; binmode STDOUT,':utf8';
sub slurp { open my $f,'<:raw',$_[0] or die "$_[0]: $!"; local $/; decode_json(<$f>) }
my $T=slurp('tools/raw/trivia.json'); my $P=slurp('tools/raw/players.json'); my %by=map{$_->{n}=>$_}@$P; my %at; { open my $f,'<:utf8','tools/raw/names.tsv' or die; while(<$f>){chomp; my ($t,$n)=split /\t/; $at{$t}=$n} }
my %place; for my $y (keys %{$T->{tables}}) { my $i=0; $place{$y}{$_}=++$i for @{$T->{tables}{$y}} } my ($LAST)=sort{$b<=>$a}keys %place;
# European clubs strong enough to be judged above their league: club => [from, level]
my %big=('Real Madrid'=>[1985,86.5],'Barcelona'=>[1985,86.5],'Bayern Munich'=>[1985,86],'Juventus'=>[1985,85],'AC Milan'=>[1986,85],'Inter Milan'=>[1986,84.5],'Atlético Madrid'=>[2011,84.5],'Borussia Dortmund'=>[1990,83],'Paris Saint-Germain'=>[2012,85],'Roma'=>[1985,82],'Napoli'=>[1985,82.5],'Lazio'=>[1995,82],'Valencia'=>[1998,82],'Bayer Leverkusen'=>[1996,82.5],'Sevilla'=>[2005,81.5],'Lyon'=>[2001,81.5],'Monaco'=>[1985,80.5],'Marseille'=>[1985,80.5],'Porto'=>[1985,80.5],'Benfica'=>[1985,80],'Ajax'=>[1985,80],'PSV Eindhoven'=>[1985,79],'Parma'=>[1992,81.5],'Fiorentina'=>[1990,80.5],'RB Leipzig'=>[2016,81.5],'Deportivo La Coruña'=>[1992,81],'Villarreal'=>[2003,80.5],'Atalanta'=>[2016,82],'Real Sociedad'=>[2012,80],'Athletic Bilbao'=>[1985,80],'Schalke 04'=>[1996,80],'Celtic'=>[1985,76],'Rangers'=>[1985,76],'Sporting CP'=>[1985,79.5]);
# 'FC Barcelona', 'Barcelona' and 'Futbol Club Barcelona' are one club
sub club { my $c=shift; $c=~s/^(?:FC|AC|AS|SS|SSC|ACF|S\.L\.|SL|RCD?|AFC|A\.C\.|A\.S\.|S\.S\.|Olympique de|Bayer 04|Olympique) (?=\S)//; $c=~s/ (?:CF|C\.F\.|FC|BC|Calcio(?: 1913)?|C\.P\.)$//; {Lyonnais=>'Lyon',Leverkusen=>'Bayer Leverkusen',Milan=>'AC Milan',Internazionale=>'Inter Milan',PSV=>'PSV Eindhoven','Paris Saint Germain'=>'Paris Saint-Germain','Deportivo de La Coruña'=>'Deportivo La Coruña'}->{$c}//$c }
sub base { my ($c,$y,$d)=@_;
  if ($y>=1992 && (my $p=$place{$y}{$c}//($y>$LAST?($place{$LAST}{$c}//($d=~/^Premier League/?17:0)):0))) { return (84-.34*($p-1),38) }
  if (my $b=$big{club($c)}) { return ($b->[1]-1.3-($y<$b->[0]?2:0),36) if $d!~/\bB\b|Segunda|Serie B|2\. / }
  return (79,36) if $y<1992 && $d=~/^(?:Football League )?First Division/; return (79,36) if $d=~/^(?:La Liga|Serie A$|Bundesliga|Primera Divisi[oó]n$|Serie A \(Ital)/; return (77,36) if $d=~/^(?:Ligue 1|Division 1$|French Division 1)/;
  return (73.5,34) if $d=~/^(?:Eredivisie|Primeira|Belgian|Belgian Pro|S[üu]per Lig|Russian Premier|Ukrainian|Campeonato Brasileiro S.rie A|S.rie A|Argentine|Süper)/; return (71.5,44) if $d=~/Championship$|^(?:Football League )?First Division/; return (70,34) if $d=~/^(?:Scottish Prem|MLS|Major League|Saudi|Liga MX|Danish|Allsvenskan|Swiss|Greek|Super League|Austrian|Eliteserien|Tippeligaen)/; return (65,40) if length $d; return (69,38) }
my %nation=((map{$_=>1}qw(Brazil France Germany Argentina Spain Italy England Netherlands Portugal)),(map{$_=>.85}qw(Belgium Croatia Uruguay Colombia)),(map{$_=>.7}('Denmark','Sweden','Serbia','Czech Republic','Mexico','Chile','Senegal','Nigeria','Ivory Coast','Cameroon','Ghana','Morocco','Egypt','Algeria','Switzerland','Poland','Turkey','Ukraine','Norway','Russia','Romania','Bulgaria','United States','Japan','South Korea','Republic of Ireland','Scotland','Wales','Austria','Ecuador')));
# individual honours, read from "Honours" sections: the award's exact name, points, what to call it. Second places, shortlists,
# monthly awards and unofficial selections don't match, because these are shown to players and have to be right.
my @award=(
  [qr/^(?:FIFA )?Ballon d.Or(?: ?\/ ?FIFA Ballon d.Or)?$/i,7,"Ballon d'Or"],[qr/^(?:The Best FIFA Men.s Player|FIFA World Player of the Year)$/i,6,'World Player of the Year'],
  [qr/^PFA (?:Players.? ?)?(?:Player.?s?.? )?Player of the Year$/i,4,'PFA Player of the Year'],[qr/^(?:FWA|Football Writers.? Association) (?:Footballer|Player) of the Year$/i,3,'Footballer of the Year'],
  [qr/^(?:FIFA ?\/? ?)?FIFPro (?:Men.s )?World ?(?:11|XI)$/i,3,'FIFPro World XI'],[qr/^UEFA Team of the Year$/i,3,'UEFA Team of the Year'],[qr/^UEFA (?:Men.s Player|Best Player|Club Footballer) (?:in Europe|of the Year)(?: Award)?$/i,4,'UEFA Player of the Year'],
  [qr/^FIFA World Cup (Golden Ball|Golden Boot|Golden Glove|Golden Shoe|All-Star Team|Dream Team|Best Young Player)(?: Award)?$/i,3,'World Cup HIT'],[qr/^UEFA Champions League (?:Squad|Team) of the (?:Season|Tournament)$/i,2,'Champions League Team of the Season'],
  [qr/^UEFA (?:European Championship|Euro)(?: \d{4})? Team of the Tournament$/i,2,'Euros Team of the Tournament'],[qr/^UEFA (?:European Championship|Euro)(?: \d{4})? (?:Player of the Tournament|Golden Boot)$/i,3,'Euros award winner'],
  [qr/^(Serie A|La Liga|Bundesliga|(?:UNFP )?Ligue 1)(?: Awards?)? (?:Footballer|Player|Best Player) of the (?:Year|Season)$/i,4,'HIT Player of the Season'],[qr/^(Serie A|La Liga|Bundesliga|(?:UNFP )?Ligue 1) Team of the (?:Year|Season)$/i,2,'HIT Team of the Season'],
  [qr/^(Serie A|La Liga|Bundesliga|Ligue 1) (?:top (?:goal ?)?scorer|Golden Boot)$/i,2.5,'HIT top scorer'],[qr/^Pichichi(?: Trophy)?$/i,3,'La Liga top scorer'],[qr/^Capocannoniere$/i,2.5,'Serie A top scorer'],[qr/^European Golden (?:Shoe|Boot)$/i,3,'European Golden Shoe'],
  [qr/^(German|French|Dutch|Italian|South American|Belgian) (?:Player|Footballer) of the Year$/i,3,'HIT Footballer of the Year'],[qr/^(?:CAF )?African (?:Footballer|Player) of the Year$/i,3,'African Footballer of the Year'],[qr/^Golden Boy(?: Award)?$/i,2,'Golden Boy'],
  [qr/^PFA Young Player of the Year$/i,1.5,'PFA Young Player of the Year'],[qr/^Copa Am[eé]rica (Best Player|Golden Ball|Golden Boot|Team of the Tournament)$/i,1.5,'Copa América HIT'],[qr/^(.+?)(?: F\.?C\.?)?(?:'s)? (?:Supporters.? |Fans.? |Players.? |Official |Club )*(?:Player|Footballer) of the (?:Season|Year)(?: Award)?$/i,1.6,'CLUB']);
my %L=('unfp ligue 1'=>'Ligue 1','kicker bundesliga'=>'Bundesliga','vdv bundesliga'=>'Bundesliga','serie a'=>'Serie A','la liga'=>'La Liga','liga'=>'La Liga','bundesliga'=>'Bundesliga','ligue 1'=>'Ligue 1');
my $dec=JSON::PP->new; my (%seen,@rows);
for my $f (sort glob 'tools/raw/wiki/*.tsv') { open my $h,'<:utf8',$f or die; while (<$h>) { chomp; my ($asked,$t,$q,$js)=split /\t/,$_,4; next if $seen{$t}++; my $n=$at{$t}//next; my $p=$by{$n}; my $d=$dec->decode($js);
  my $H=$T->{honours}{$n}||{}; my %own; my $pos=$p->{p}[0]; my %plus; # season => points for honours won in it
  my $won=sub{ my ($label,$pts,@y)=@_; @y=(0) unless @y; my %u; @y=grep{!$u{$_}++}@y; $own{$label}[0]+=@y; $own{$label}[1]=$pts; $own{$label}[2]{$_}=1 for @y; $plus{$_}+=$pts for grep{$_}@y };
  $won->('PFA Team of the Year',3,@{$H->{toty}}) if $H->{toty}; $won->('Player of the Season',4,map{$_->[0]}@{$T->{lists}{season}{$n}}) if $T->{lists}{season}{$n}; $won->('Golden Boot',2.5,map{$_->[0]}@{$T->{lists}{boot}{$n}}) if $T->{lists}{boot}{$n}; $won->('Golden Glove',1.5,map{$_->[0]}@{$T->{lists}{glove}{$n}}) if $T->{lists}{glove}{$n};
  my $hon=$d->{hon}//''; my $team=''; my ($wc,$cl)=(0,0); my @ls=split /\n/,$hon;
  for (@ls) { my $l=$_; my $txt=plain($l); if ($l=~/^\s*'''|^;|^===/) { $team=$txt; $team=~s/^[;=\s]+|[=\s]+$//g; next } next unless $l=~/^\s*\*/; $txt=~s/^[*\s]+//;
    $txt=~s/;\s*(?:runner.?up|second|third|nominee|finalist).*//i; # "1987; runner-up: 1988" was won once
    if ($txt=~/runner.?up/i) { (my $w=$txt)=~s/;?\s*runner.?up.*//i; $wc=1 if $w=~/^FIFA World Cup:/ ; $cl++ if $w=~/^(?:UEFA )?Champions League:/; next }
    if ($txt=~/^FIFA World Cup:\s*\d{4}/) { $wc=1; next } if ($txt=~/^(?:UEFA )?Champions League:(.*)/) { my @y=$1=~/\d{4}/g; $cl+=@y; next }
    my ($award,$years)=$txt=~/^(.*?)\s*(?::|\s[–-]\s)\s*(.*)$/; next unless defined $award; $years=~s{\s*;.*}{}; $award=~s/’/'/g; $award=~s/^(?:Professional Footballers' Association|PFA) /PFA /;
    next if $years=~/nomin|short.?list|runner|second|third|fourth|fifth|\b\d+(?:nd|rd|th)\b|bronze|silver|place|month|championship|league (?:one|two)|(?:first|second|third) division|u-?\d\d/i;
    next if $years!~/^[\s\d–,;&\/-]*(?:\([^)]*\))?(?:Premier League|FA Premier League|and|,|\s|[\d–-])*$/i; # only a plain list of years can be counted
    for my $a (@award) { next unless $award=~$a->[0]; my $hit=$1//''; my $label=$a->[2]; $hit=~s/^UNFP //i; $label=~s/HIT/$hit/;
      my (@y,%d); while ($years=~/(\d{4})(\s*[–-]\s*\d{2,4})?/g) { push @y,$2?$1+0:$1-1 } @y=grep{!$d{$_}++}@y; last unless @y;
      if ($label eq 'CLUB') { my $c=cname($hit); last unless grep{$place{$_}{$c}}keys %place; $label="$c Player of the Season" }
      last if $own{$label}; # the first line for an award counts
      $won->($label,$a->[1],@y); last } }
  # every league season
  my (%s,%tables); for (seasons_table($d->{stats})) { my ($c,$y,$div,$ap,$g)=@$_; $tables{$y}=1; push @{$s{$y}},[$c,$div,$ap,$g//0] }
  if (!%s) { my $x=$d->{lead}; my %i; $x=~s{\|\s*((?:years|clubs|caps|goals)\d+\s*=)}{\n| $1}g; while ($x=~/^\s*\|\s*([a-z_]+\d*)\s*=[ \t]*(.*?)\s*$/gmi) { $i{lc $1}//=$2 }
    for my $k (1..40) { my $c=$i{"clubs$k"}//next; my ($l)=$c=~/\[\[([^|\]]+)/; $l//=plain($c); my ($a,$b)=(plain($i{"years$k"})=~/(\d{4})/g)[0,-1]; next unless $a; $b=$LAST+1 if !defined $b || plain($i{"years$k"})=~m{[–-]\s*$}; $b=$a+1 if $b<=$a; my ($ap)=plain($i{"caps$k"})=~/(\d+)/; my ($g)=plain($i{"goals$k"})=~/(\d+)/; next unless $ap;
      for my $y ($a..$b-1) { my $cc=cname($l); push @{$s{$y}},[$cc,($place{$y}&&$place{$y}{$cc})?'Premier League':'',$ap/($b-$a),($g//0)/($b-$a)] } } }
  my ($caps)=(0); { my $x=$d->{lead}; $x=~s{national_(team|caps)(\d)}{national$1$2}g; $x=~s{\|\s*(national(?:team|caps)\d+\s*=)}{\n| $1}g; my %i; while ($x=~/^\s*\|\s*(national[a-z_]*\d+)\s*=[ \t]*(.*?)\s*$/gmi) { $i{lc $1}//=$2 } for my $k (1..12) { my $v=plain($i{"nationalteam$k"}//''); next if !$v || $v=~/U-?\d\d|under|olympic|\bB\b|XI|futsal|youth|Catalonia|Basque|Galicia/i; my ($c)=plain($i{"nationalcaps$k"}//'')=~/(\d+)/; $caps=$c if ($c//0)>$caps } }
  my $w=$nation{$p->{c}//''}//.45; my $int=$w*3.2*(1-exp(-$caps/35));
  my @lv; for my $y (keys %s) { my ($ap,$sum,$g,$len)=(0,0,0,0); for (@{$s{$y}}) { my ($b,$n)=base($_->[0],$y,$_->[1]); next unless $_->[2]; $ap+=$_->[2]; $sum+=$b*$_->[2]; $len+=$n*$_->[2]; $g+=$_->[3] } next if $ap<4; my $b=$sum/$ap; my $share=$ap/($len/$ap); $share=1 if $share>1; my $l=$b-($share<.7?(.7-$share)*11:0);
    my ($par,$per,$top)=$pos eq 'FW'?(9,.33,6):$pos eq 'MF'?(5,.36,4):$pos eq 'DF'?(3,.3,1.5):(99,0,0); my $x=($g-$par)*$per; my $low=$pos eq "FW"?-2:0; $x=$low if $x<$low; $x=$top if $x>$top; $x*=.5 if $b<75; my $h=$plus{$y}//0; $h=6 if $h>6; push @lv,$l+$x+$h*.6+($pos eq "DF"?.8:0) }
  @lv=sort{$b<=>$a}@lv; next unless @lv; my @b=@lv[0..($#lv<2?$#lv:2)]; push @b,$b[-1]-3 while @b<3; my $peak=($b[0]+$b[1]+$b[2])/3+$int;
  my $long=0; for (@lv) { my $v=$_+$int-83; $long+=$v>4?1:$v>0?$v/4:0 } # seasons at a high level
  my $sum=0; for (values %own) { my ($c,$pts)=@$_; $sum+=$pts*$c**.8 } my $score=$peak+4.5*(1-exp(-$long/5))+9.5*(1-exp(-$sum/15));
  # the reason, best honour first
  my @w; push @w,'Hall of Fame' if $H->{hof}; for (sort{$own{$b}[1]*$own{$b}[0]**.6<=>$own{$a}[1]*$own{$a}[0]**.6||$a cmp $b}keys %own) { my $c=$own{$_}[0]; push @w,($c>1?"$c × ":'').$_ }
  push @w,'World Cup winner' if $wc; push @w,$cl>1?"$cl × Champions League winner":'Champions League winner' if $cl; push @w,"$caps caps for $p->{c}" if $caps>=20 && $p->{c};
  my $yrs=0; $yrs+=grep{ref $_?($_->[1]>=15):1}@{$_->[6]||[]} for @{$p->{s}}; push @w,"$yrs Premier League seasons" if @w<2 && $yrs>=4; my %cl; $cl{$_->[0]}+=$_->[3]//0 for @{$p->{s}}; my ($main)=sort{$cl{$b}<=>$cl{$a}||$a cmp $b}keys %cl; push @w,"Played most for $main" if !@w;
  $p->{hof}=1 if $H->{hof}; $p->{v}=$score; $p->{w}=join(', ',@w[0..($#w>1?1:$#w)]); push @rows,[$score,$n,$pos,$peak,$long,$sum,$caps,$p->{w}] } }
my @CUT=(79,84,87.5,93,97.5); # score needed for each grade above the lowest. The Hall of Fame is always Legendary.
# Goalkeepers get slightly lower lines for the top two grades: there are few great ones to choose from.
for my $p (@$P) { my $v=delete $p->{v}; my $hof=delete $p->{hof}; if (!defined $v) { $p->{r}=0; $p->{w}//='Played for '.$p->{s}[0][0]; next } my @cut=@CUT; @cut[3,4]=(91.5,96.5) if $p->{p}[0] eq 'GK'; my $g=grep{$v>=$_}@cut; $p->{r}=$hof?5:$g }
my $js=JSON::PP->new->utf8->canonical; open my $o,'>:raw','tools/raw/players.json' or die; print $o "[\n",join(",\n",map{$js->encode($_)}@$P),"\n]\n"; close $o;
open my $r,'>:utf8','tools/raw/ratings.tsv' or die; printf $r "%.1f\t%s\t%s\tpeak %.1f\tlong %.1f\thon %.1f\tcaps %d\t%s\n",@$_ for sort{$b->[0]<=>$a->[0]}@rows; close $r; my %c; $c{$_->{r}}++ for @$P; print 'Grades: ',join(', ',map{"$_: $c{$_}"}sort keys %c),"\n";
